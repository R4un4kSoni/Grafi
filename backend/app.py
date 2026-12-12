import io
import os
import uuid
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import pandas as pd
import numpy as np

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")
ASSETS_DIR = os.path.join(ROOT_DIR, "assets")

app = Flask(__name__, static_folder=None)
CORS(app)

DATASETS = {}
MAX_ROWS = 5000


def _clean_numeric_series(series):
    """Parse numeric values from strings containing currency symbols, commas, or %."""
    cleaned = series.astype(str).str.strip().replace(r"[\$€£¥₹%,]", "", regex=True)
    cleaned = cleaned.replace({"": np.nan, "nan": np.nan, "None": np.nan})
    return pd.to_numeric(cleaned, errors="coerce")


def _missing_count(series):
    """Count NaN and blank/whitespace-only entries without double counting."""
    is_na = series.isna()
    is_blank = (~is_na) & (series.astype(str).str.strip() == "")
    return int((is_na | is_blank).sum())


def df_to_preview(df, limit=15):
    preview = df.head(limit).replace({np.nan: ""})
    return preview.to_dict(orient="records")


def detect_columns(df):
    columns = []
    numeric_cols = []
    total_rows = len(df)
    for col in df.columns:
        series = df[col]
        missing = _missing_count(series)
        non_empty_count = total_rows - missing
        converted = _clean_numeric_series(series)
        numeric_ratio = float(converted.notna().sum()) / float(non_empty_count) if non_empty_count else 0.0
        is_numeric = numeric_ratio >= 0.7
        col_type = "numeric" if is_numeric else "categorical"
        if is_numeric:
            numeric_cols.append(col)
        columns.append({
            "name": col,
            "type": col_type,
            "nonNull": int(non_empty_count),
            "missing": missing,
        })
    return columns, numeric_cols


def numeric_summary(df, numeric_cols):
    summary = []
    for col in numeric_cols:
        clean = _clean_numeric_series(df[col]).dropna()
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
    total_rows = len(df)
    for col in df.columns:
        missing = _missing_count(df[col])
        out.append({
            "column": col,
            "missing": missing,
            "missingPercent": round((missing / total_rows * 100), 2) if total_rows else 0.0,
        })
    return out


def compute_correlations(df, numeric_cols):
    if len(numeric_cols) < 2:
        return []
    corr_df = pd.DataFrame({col: _clean_numeric_series(df[col]) for col in numeric_cols})
    corr = corr_df.corr(numeric_only=True)
    cols = list(corr.columns)
    pairs = []
    for i in range(len(cols)):
        for j in range(i + 1, len(cols)):
            val = corr.iloc[i, j]
            if pd.isna(val):
                continue
            pairs.append({
                "colA": cols[i],
                "colB": cols[j],
                "corr": round(float(val), 4),
            })
    pairs.sort(key=lambda x: abs(x["corr"]), reverse=True)
    return pairs[:6]


def build_analysis(df, name):
    df = df.copy()
    df.columns = [str(c).strip() if str(c).strip() else f"Column {i + 1}" for i, c in enumerate(df.columns)]

    columns, numeric_cols = detect_columns(df)
    summary = numeric_summary(df, numeric_cols)
    missing = missing_values(df)
    corr_pairs = compute_correlations(df, numeric_cols)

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


def _read_csv_upload(file_storage):
    raw = file_storage.read()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("latin-1")
    df = pd.read_csv(io.StringIO(text), sep=None, engine="python")
    if len(df) > MAX_ROWS:
        df = df.head(MAX_ROWS)
    df.columns = [str(c).strip() if str(c).strip() else f"Column {i + 1}" for i, c in enumerate(df.columns)]
    return df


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
        df = _read_csv_upload(file)
    except Exception as exc:
        return jsonify({"error": f"Could not parse CSV: {exc}"}), 400

    if df.empty:
        return jsonify({"error": "The CSV file is empty."}), 400

    return jsonify(build_analysis(df, file.filename))


@app.post("/api/compare")
def compare():
    if "fileA" not in request.files or "fileB" not in request.files:
        return jsonify({"error": "Upload two CSV files as fileA and fileB."}), 400

    try:
        df_a = _read_csv_upload(request.files["fileA"])
        df_b = _read_csv_upload(request.files["fileB"])
    except Exception as exc:
        return jsonify({"error": f"Could not parse CSV files: {exc}"}), 400

    common = [c for c in df_a.columns if c in set(df_b.columns)]
    _, num_a = detect_columns(df_a)
    _, num_b = detect_columns(df_b)
    common_numeric = [c for c in common if c in set(num_a) and c in set(num_b)]

    return jsonify({
        "fileA": {"name": request.files["fileA"].filename, "rows": int(len(df_a)), "columns": list(df_a.columns)},
        "fileB": {"name": request.files["fileB"].filename, "rows": int(len(df_b)), "columns": list(df_b.columns)},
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
    if path.startswith("assets/"):
        return send_from_directory(ROOT_DIR, path)
    return send_from_directory(FRONTEND_DIR, path)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
