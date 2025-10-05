import os
from flask import Flask, request, jsonify
import re
from typing import Dict, List, Set, Tuple

import nltk
from nltk.corpus import stopwords
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

app = Flask(__name__)

PORT = int(os.getenv("PORT", "6000"))

# Ensure stop words are loaded once at import
stop_words = set(stopwords.words("english"))

# Mapping of canonical skills to the regex patterns that should be treated as matches
SKILL_PATTERNS_RAW: Dict[str, List[str]] = {
    "javascript": [r"\\bjavascript\\b", r"\\bjs\\b"],
    "nodejs": [r"\\bnode\\.?js\\b", r"\\bnode\\s*js\\b"],
    "react": [r"\\breact\\.?js\\b", r"\\breact\\b"],
    "express": [r"\\bexpress\\.?js\\b", r"\\bexpress\\b"],
    "typescript": [r"\\btypescript\\b", r"\\bts\\b"],
    "python": [r"\\bpython\\b"],
    "java": [r"\\bjava\\b"],
    "sql": [r"\\bsql\\b", r"\\bmy\\s*sql\\b", r"\\bmysql\\b", r"\\bpostgres(?:ql)?\\b", r"\\bmssql\\b"],
    "mongodb": [r"\\bmongo\\s?db\\b"],
    "aws": [r"\\baws\\b", r"amazon web services"],
    "docker": [r"\\bdocker\\b"],
    "kubernetes": [r"\\bkubernetes\\b", r"\\bk8s\\b"],
    "html": [r"\\bhtml\\b"],
    "css": [r"\\bcss\\b"],
    "git": [r"\\bgit\\b", r"version control"],
    "agile": [r"\\bagile\\b", r"\\bscrum\\b"],
    "communication": [r"\\bcommunication\\b", r"\\bcommunicat\\w*\\b"],
    "teamwork": [r"\\bteamwork\\b", r"\\bteam player\\b", r"\\bteam\\b", r"\\bcollaborat\\w*\\b"],
    "leadership": [r"\\bleader\\w*\\b"],
    "experience": [r"\\bexperience\\b"],
}

SKILL_PATTERNS: Dict[str, List[re.Pattern]] = {
    skill: [re.compile(pattern, re.IGNORECASE) for pattern in patterns]
    for skill, patterns in SKILL_PATTERNS_RAW.items()
}

# Canonical token replacements for quick normalization
SIMPLE_SYNONYMS: Dict[str, str] = {
    "js": "javascript",
    "javascript": "javascript",
    "node": "nodejs",
    "nodejs": "nodejs",
    "express": "express",
    "expressjs": "express",
    "react": "react",
    "reactjs": "react",
    "ts": "typescript",
    "typescript": "typescript",
    "python": "python",
    "java": "java",
    "mysql": "sql",
    "postgres": "sql",
    "postgresql": "sql",
    "sql": "sql",
    "mssql": "sql",
    "mongo": "mongodb",
    "mongodb": "mongodb",
    "aws": "aws",
    "docker": "docker",
    "k8s": "kubernetes",
    "kubernetes": "kubernetes",
    "html": "html",
    "css": "css",
    "git": "git",
    "agile": "agile",
    "scrum": "agile",
    "communication": "communication",
    "communicate": "communication",
    "communicator": "communication",
    "team": "teamwork",
    "teamwork": "teamwork",
    "collaboration": "teamwork",
    "collaborate": "teamwork",
    "leader": "leadership",
    "lead": "leadership",
    "leadership": "leadership",
    "experience": "experience",
}

# Weighted importance of skills (higher => more impact on weighted score)
SKILL_WEIGHTS: Dict[str, float] = {
    "nodejs": 3.0,
    "react": 2.8,
    "javascript": 2.5,
    "express": 2.2,
    "typescript": 1.9,
    "python": 2.0,
    "java": 1.8,
    "sql": 2.6,
    "mongodb": 1.7,
    "aws": 2.0,
    "docker": 1.8,
    "kubernetes": 1.8,
    "html": 1.4,
    "css": 1.3,
    "git": 1.4,
    "agile": 1.2,
    "communication": 0.7,
    "teamwork": 0.7,
    "leadership": 0.9,
    "experience": 0.4,
}

IMPORTANT_WEIGHT_THRESHOLD = 1.5  # Missing skills at/above this weight are highlighted in suggestions


def clean_text(text: str) -> str:
    """Lowercase, remove special chars, tokenize, remove stopwords."""
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    tokens = nltk.word_tokenize(text)
    filtered_tokens = [token for token in tokens if token not in stop_words and len(token) > 2]
    return " ".join(filtered_tokens)


def normalize_tokens(text: str) -> List[str]:
    cleaned = clean_text(text)
    if not cleaned:
        return []
    normalized = []
    for token in cleaned.split():
        normalized.append(SIMPLE_SYNONYMS.get(token, token))
    return normalized


def extract_skills_from_text(text: str) -> Set[str]:
    """Use regex patterns to detect canonical skills within raw text."""
    lowered = text.lower()
    detected: Set[str] = set()
    for skill, patterns in SKILL_PATTERNS.items():
        if any(pattern.search(lowered) for pattern in patterns):
            detected.add(skill)
    return detected


def collect_skills(text: str) -> Set[str]:
    """Aggregate skills detected via patterns and normalized tokens."""
    skills = extract_skills_from_text(text)
    normalized_tokens = normalize_tokens(text)
    for token in normalized_tokens:
        if token in SKILL_WEIGHTS:
            skills.add(token)
    return skills


def compute_weighted_skill_score(resume_skills: Set[str], jd_skills: Set[str]) -> Tuple[float, Set[str], Set[str]]:
    if not jd_skills:
        return 0.0, set(), set()

    matched_skills = jd_skills & resume_skills
    missing_skills = jd_skills - resume_skills

    total_weight = sum(SKILL_WEIGHTS.get(skill, 1.0) for skill in jd_skills)
    matched_weight = sum(SKILL_WEIGHTS.get(skill, 1.0) for skill in matched_skills)

    if total_weight == 0:
        return 0.0, matched_skills, missing_skills

    weighted_score = (matched_weight / total_weight) * 100
    return weighted_score, matched_skills, missing_skills


def build_feedback(matched: Set[str], missing: Set[str], tfidf_score: float, weighted_score: float) -> str:
    matched_list = sorted(matched, key=lambda skill: SKILL_WEIGHTS.get(skill, 1.0), reverse=True)
    missing_list = sorted(missing, key=lambda skill: SKILL_WEIGHTS.get(skill, 1.0), reverse=True)

    matched_summary = ", ".join(matched_list[:5]) if matched_list else "None"
    missing_summary = ", ".join(missing_list[:5]) if missing_list else "None"

    feedback = (
        f"TF-IDF similarity: {tfidf_score:.2f}% | "
        f"Weighted skill match: {weighted_score:.2f}% | "
        f"Matched: {matched_summary} | Missing: {missing_summary}"
    )
    return feedback


def analyze_resume_vs_jd(resume_text: str, jd_text: str) -> Dict[str, object]:
    resume_tokens = normalize_tokens(resume_text)
    jd_tokens = normalize_tokens(jd_text)

    resume_skills = collect_skills(resume_text)
    jd_skills = collect_skills(jd_text)

    weighted_score, matched_skills, missing_skills = compute_weighted_skill_score(resume_skills, jd_skills)

    if resume_tokens and jd_tokens:
        vectorizer = TfidfVectorizer()
        vectors = vectorizer.fit_transform([" ".join(resume_tokens), " ".join(jd_tokens)])
        tfidf_score = float(cosine_similarity(vectors[0:1], vectors[1:2])[0][0] * 100)
    else:
        tfidf_score = 0.0

    if jd_skills:
        final_score = round((tfidf_score * 0.6) + (weighted_score * 0.4), 2)
    else:
        final_score = round(tfidf_score, 2)

    matched_sorted = sorted(matched_skills, key=lambda skill: SKILL_WEIGHTS.get(skill, 1.0), reverse=True)
    missing_sorted = sorted(missing_skills, key=lambda skill: SKILL_WEIGHTS.get(skill, 1.0), reverse=True)

    suggestions = [
        skill for skill in missing_sorted
        if SKILL_WEIGHTS.get(skill, 1.0) >= IMPORTANT_WEIGHT_THRESHOLD
    ][:5]

    feedback = build_feedback(matched_skills, missing_skills, tfidf_score, weighted_score)

    return {
        "matched_skills": matched_sorted,
        "missing_skills": missing_sorted,
        "score": final_score,
        "feedback": feedback,
        "suggestions": suggestions,
    }


@app.post("/analyze")
def analyze():
    data = request.get_json(force=True)
    resume_text = data.get("resume", "")
    jd_text = data.get("jd", "")

    if not resume_text or not jd_text:
        return jsonify({"error": "Both resume and job description required"}), 400

    result = analyze_resume_vs_jd(resume_text, jd_text)
    return jsonify(result)


@app.get("/")
def health():
    return {"status": "ok", "service": "NLP Service Phase 3"}


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=PORT, debug=True)
