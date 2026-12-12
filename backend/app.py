import io
import os
import uuid
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import pandas as pd
import numpy as np

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(os.path.dirname(BASE_DIR), 'frontend')
ASSETS_DIR = os.path.join(os.path.dirname(BASE_DIR), 'assets')

app = Flask(__name__, static_folder=None)
CORS(app)

# Simple in-memory store for demo purposes
DATASETS = {}


def df_to_preview(df, limit=12):
    preview = df.head(limit).replace({np.nan: ""})
    return preview.to_dict(orient="records")


def detect_columns(df):
    columns = []
    numeric_cols = []
    for col in df.columns:
        series = df[col]
        # Try numeric conversion
        converted = pd.to_numeric(series.replace(r'[\$,%,]', '', regex=True), errors='coerce')
        non_empty = series.replace("", np.nan).dropna()
        numeric_ratio = float(converted.notna().sum()) / float(len(non_empty)) if len(non_empty) else 0.0
        is_numeric = numeric_ratio >= 0.7
        col_type = "numeric" if is_numeric else "categorical"
        if is_numeric:
            numeric_cols.append(col)
        columns.append({
            "name": col,
            "type": col_type,
            "nonNull": int(series.notna().sum()),
            "missing": int(series.isna().sum()),
        })
    return columns, numeric_cols


def numeric_summary(df, numeric_cols):
    summary = []
    for col in numeric_cols:
        series = pd.to_numeric(df[col].replace(r'[\$,%,]', '', regex=True), errors='coerce')
        clean = series.dropna()
        if clean.empty:
            continue
        summary.append({
            "column": col,
            "count": int(clean.count()),
            "mean": round(float(clean.mean()), 4),
            "median": round(float(clean.median()), 4),
            "min": round(float(clean.min()), 4),
            "max": round(float(clean.max()), 4),
            "std": round(float(clean.std()), 4) if len(clean) > 1 else 0.0,
        })
    return summary


def missing_values(df):
    out = []
    for col in df.columns:
        missing = int(df[col].isna().sum()) + int((df[col].astype(str).str.strip() == "").sum())
        # avoid double counting NaN as empty string in some cases
        missing = min(missing, len(df))
        out.append({
            "column": col,
            "missing": int(df[col].isna().sum()),
            "missingPercent": round((int(df[col].isna().sum()) / len(df) * 100), 2) if len(df) else 0.0
        })
    return out


def build_analysis(df, name):
    # Normalize column names
    df = df.copy()
    df.columns = [str(c).strip() if str(c).strip() else f"Column {i+1}" for i, c in enumerate(df.columns)]

    columns, numeric_cols = detect_columns(df)
    summary = numeric_summary(df, numeric_cols)
    missing = missing_values(df)

    # Correlation (top pairs)
    corr_pairs = []
    if len(numeric_cols) >= 2:
        corr_df = pd.DataFrame()
        for col in numeric_cols:
            corr_df[col] = pd.to_numeric(df[col].replace(r'[\$,%,]', '', regex=True), errors='coerce')
        corr = corr_df.corr(numeric_only=True)
        cols = list(corr.columns)
        for i in range(len(cols)):
            for j in range(i + 1, len(cols)):
                val = corr.iloc[i, j]
                if pd.isna(val):
                    continue
                corr_pairs.append({
                    "colA": cols[i],
                    "colB": cols[j],
                    "corr": round(float(val), 4)
                })
        corr_pairs.sort(key=lambda x: abs(x["corr"]), reverse=True)
        corr_pairs = corr_pairs[:6]

    dataset_id = uuid.uuid4().hex[:10]
    DATASETS[dataset_id] = df

    return {
        "id": dataset_id,
        "name": name,
        "rows": int(len(df)),
        "columnsCount": int(len(df.columns)),
        "headers": list(df.columns),
        "columns": columns,
        "numericColumns": numeric_cols,
        "preview": df_to_preview(df),
        "summary": summary,
        "missing": missing,
        "correlations": corr_pairs,
    }


@app.get("/api/health")
def health():
    return jsonify({"ok": True})


@app.post("/api/analyze")
def analyze():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded. Use form field name 'file'."}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No file selected."}), 400
    if not file.filename.lower().endswith(".csv"):
        return jsonify({"error": "Please upload a .csv file."}), 400

    try:
        raw = file.read()
        # Try utf-8 then fallback
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            text = raw.decode("latin-1")
        df = pd.read_csv(io.StringIO(text))
    except Exception as e:
        return jsonify({"error": f"Could not parse CSV: {str(e)}"}), 400

    if df.empty:
        return jsonify({"error": "The CSV file is empty."}), 400

    # Limit rows for demo
    if len(df) > 5000:
        df = df.head(5000)

    result = build_analysis(df, file.filename)
    return jsonify(result)


@app.post("/api/compare")
def compare():
    if "fileA" not in request.files or "fileB" not in request.files:
        return jsonify({"error": "Upload two CSV files as fileA and fileB."}), 400

    def read_df(f):
        raw = f.read()
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            text = raw.decode("latin-1")
        df = pd.read_csv(io.StringIO(text))
        if len(df) > 5000:
            df = df.head(5000)
        df.columns = [str(c).strip() if str(c).strip() else f"Column {i+1}" for i, c in enumerate(df.columns)]
        return df

    try:
        dfA = read_df(request.files["fileA"])
        dfB = read_df(request.files["fileB"])
    except Exception as e:
        return jsonify({"error": f"Could not parse CSV files: {str(e)}"}), 400

    common = [c for c in dfA.columns if c in set(dfB.columns)]
    _, numA = detect_columns(dfA)
    _, numB = detect_columns(dfB)
    common_numeric = [c for c in common if c in set(numA) and c in set(numB)]

    return jsonify({
        "fileA": {"name": request.files["fileA"].filename, "rows": int(len(dfA)), "columns": list(dfA.columns)},
        "fileB": {"name": request.files["fileB"].filename, "rows": int(len(dfB)), "columns": list(dfB.columns)},
        "commonColumns": common,
        "commonNumericColumns": common_numeric,
    })


@app.get("/")
def serve_index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/app.html")
def serve_app_page():
    return send_from_directory(FRONTEND_DIR, "app.html")


@app.get("/<path:path>")
def serve_frontend(path):
    # Serve frontend files (css/js/html) and allow assets via /assets/*
    if path.startswith("assets/"):
        return send_from_directory(os.path.dirname(ASSETS_DIR), path)
    return send_from_directory(FRONTEND_DIR, path)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
