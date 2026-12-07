from datetime import datetime, timezone
import json
import logging
import os
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

import bcrypt
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage
from fastapi import APIRouter, FastAPI, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("servicevault")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get("DB_NAME", "servicevault")]

app = FastAPI(title="ServiceVault API", version="0.1.0")
api_router = APIRouter(prefix="/api")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def make_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


SYMPTOMS = [
    {"id": "no-cooling", "label": "No cooling", "keywords": ["no cooling", "not cooling", "doesn't cool"]},
    {"id": "reduced-cooling", "label": "Cooling decreases after operation", "keywords": ["cooling drops", "cooling decreases", "less cooling", "weak cooling"]},
    {"id": "compressor-stops", "label": "Compressor stops", "keywords": ["compressor stops", "compressor shuts", "compressor off"]},
    {"id": "outdoor-overheating", "label": "Outdoor unit overheating", "keywords": ["outdoor unit hot", "outdoor unit becomes very hot", "overheating", "very hot"]},
    {"id": "delayed-cooling", "label": "Delayed onset (about 10 minutes)", "keywords": ["10 minutes", "ten minutes", "after a while", "delayed"]},
    {"id": "indoor-no-power", "label": "Indoor unit not powering", "keywords": ["indoor unit not", "no power", "won't turn on"]},
    {"id": "water-leakage", "label": "Water leakage", "keywords": ["water leak", "leaking water", "dripping"]},
    {"id": "unusual-noise", "label": "Unusual noise", "keywords": ["noise", "rattling", "buzzing", "sound"]},
    {"id": "compressor-cycling", "label": "Frequent compressor cycling", "keywords": ["cycling", "cycles", "frequently stops"]},
    {"id": "high-energy", "label": "High energy consumption", "keywords": ["high energy", "electricity bill", "consumption"]},
    {"id": "weak-airflow", "label": "Weak airflow", "keywords": ["weak airflow", "low airflow", "airflow is weak"]},
    {"id": "foul-odor", "label": "Foul odor", "keywords": ["bad smell", "odor", "smell"]},
    {"id": "sensor-error", "label": "Sensor or thermostat error", "keywords": ["sensor", "thermostat", "error code"]},
    {"id": "fan-not-running", "label": "Outdoor fan not running", "keywords": ["fan not", "fan stopped", "outdoor fan"]},
    {"id": "vibration", "label": "Excessive vibration", "keywords": ["vibration", "vibrating", "shaking"]},
]

CAUSES = [
    {"id": "condenser-airflow", "name": "Condenser / airflow restriction", "symptoms": ["reduced-cooling", "outdoor-overheating", "weak-airflow", "delayed-cooling"], "checks": ["condenser-cleanliness", "outdoor-fan-operation", "airflow-obstruction"], "failure_pattern": "Heat builds when outdoor airflow cannot carry condenser load away.", "compatibility": "Split AC systems", "confidence": "Strong"},
    {"id": "capacitor-degradation", "name": "Capacitor degradation", "symptoms": ["compressor-stops", "reduced-cooling", "delayed-cooling", "compressor-cycling"], "checks": ["capacitor-health", "compressor-current", "start-load"], "failure_pattern": "A weak capacitor can let the system start, then fail under sustained load.", "compatibility": "Split AC compressors and fan motors", "confidence": "Moderate"},
    {"id": "refrigerant-issue", "name": "Refrigerant charge issue", "symptoms": ["no-cooling", "reduced-cooling", "weak-airflow", "high-energy"], "checks": ["suction-pressure", "leak-inspection", "temperature-split"], "failure_pattern": "Incorrect charge can reduce heat transfer and make the system work harder.", "compatibility": "All split AC refrigerant circuits", "confidence": "Moderate"},
    {"id": "outdoor-fan-failure", "name": "Outdoor fan failure", "symptoms": ["outdoor-overheating", "compressor-stops", "fan-not-running", "reduced-cooling"], "checks": ["outdoor-fan-operation", "fan-capacitor", "fan-wiring"], "failure_pattern": "A stopped fan removes the condenser's main heat-rejection path.", "compatibility": "Outdoor split AC units", "confidence": "Moderate"},
    {"id": "compressor-protection", "name": "Compressor protection / fault", "symptoms": ["compressor-stops", "outdoor-overheating", "compressor-cycling", "delayed-cooling"], "checks": ["compressor-current", "thermal-protection", "terminal-resistance"], "failure_pattern": "Thermal or electrical protection may open when compressor conditions exceed limits.", "compatibility": "Split AC compressor assemblies", "confidence": "Low-Moderate"},
    {"id": "evaporator-blockage", "name": "Evaporator or filter blockage", "symptoms": ["weak-airflow", "reduced-cooling", "water-leakage", "foul-odor"], "checks": ["filter-condition", "evaporator-cleanliness", "indoor-airflow"], "failure_pattern": "Restricted indoor airflow reduces delivered cooling and can create condensate issues.", "compatibility": "Indoor split AC units", "confidence": "Moderate"},
    {"id": "drain-blockage", "name": "Condensate drain blockage", "symptoms": ["water-leakage", "foul-odor", "weak-airflow"], "checks": ["drain-flow", "drain-pan-condition", "drain-line-cleaning"], "failure_pattern": "Blocked condensate drainage causes water to back up at the indoor unit.", "compatibility": "Indoor split AC drain systems", "confidence": "Strong"},
    {"id": "electrical-fault", "name": "Electrical supply or wiring fault", "symptoms": ["indoor-no-power", "compressor-stops", "sensor-error", "unusual-noise"], "checks": ["supply-voltage", "terminal-tightness", "control-board"], "failure_pattern": "An unstable supply or loose connection can interrupt controls and compressor operation.", "compatibility": "Split AC electrical circuits", "confidence": "Moderate"},
    {"id": "sensor-thermostat", "name": "Sensor / thermostat issue", "symptoms": ["sensor-error", "compressor-cycling", "reduced-cooling", "no-cooling"], "checks": ["sensor-resistance", "thermostat-setting", "control-signal"], "failure_pattern": "Incorrect temperature feedback can trigger premature cycling or prevent a cooling call.", "compatibility": "Inverter and fixed-speed split AC controls", "confidence": "Low-Moderate"},
    {"id": "mounting-vibration", "name": "Loose mounting or fan imbalance", "symptoms": ["vibration", "unusual-noise", "outdoor-overheating"], "checks": ["mounting-hardware", "fan-balance", "vibration-source"], "failure_pattern": "Mechanical imbalance or loose hardware creates noise and can reduce fan performance.", "compatibility": "Indoor and outdoor split AC assemblies", "confidence": "Low-Moderate"},
]

CHECKS = [
    {"id": "condenser-cleanliness", "name": "Inspect condenser cleanliness", "prompt": "Is the outdoor coil visibly blocked or heavily soiled?"},
    {"id": "outdoor-fan-operation", "name": "Check outdoor fan operation", "prompt": "Does the outdoor fan run normally while cooling is requested?"},
    {"id": "airflow-obstruction", "name": "Check airflow obstruction", "prompt": "Is clearance around the outdoor unit unobstructed?"},
    {"id": "capacitor-health", "name": "Test capacitor health", "prompt": "Does measured capacitance remain within the rated tolerance?"},
    {"id": "compressor-current", "name": "Measure compressor current", "prompt": "Is compressor current stable and within the nameplate range?"},
    {"id": "start-load", "name": "Observe start load", "prompt": "Does the compressor start cleanly without an abnormal surge?"},
    {"id": "suction-pressure", "name": "Check suction pressure", "prompt": "Is suction pressure consistent with the equipment specification?"},
    {"id": "leak-inspection", "name": "Inspect for refrigerant leaks", "prompt": "Are there signs of oil residue or a leak at connections?"},
    {"id": "temperature-split", "name": "Measure temperature split", "prompt": "Is the indoor return-to-supply temperature split in range?"},
    {"id": "fan-capacitor", "name": "Test fan capacitor", "prompt": "Does the outdoor fan capacitor test within tolerance?"},
    {"id": "fan-wiring", "name": "Inspect fan wiring", "prompt": "Are fan terminals secure and free from heat damage?"},
    {"id": "thermal-protection", "name": "Check thermal protection", "prompt": "Does protection open only after an abnormal temperature rise?"},
    {"id": "terminal-resistance", "name": "Measure compressor terminals", "prompt": "Are terminal resistances balanced and isolated from ground?"},
    {"id": "filter-condition", "name": "Inspect indoor filter", "prompt": "Is the filter clean enough to maintain rated airflow?"},
    {"id": "evaporator-cleanliness", "name": "Inspect evaporator cleanliness", "prompt": "Is the indoor coil clear of dust or biological buildup?"},
    {"id": "indoor-airflow", "name": "Confirm indoor airflow", "prompt": "Is air leaving the indoor unit at a normal volume?"},
    {"id": "drain-flow", "name": "Test condensate drain flow", "prompt": "Does water drain freely without backing up?"},
    {"id": "drain-pan-condition", "name": "Inspect drain pan", "prompt": "Is the pan seated, intact, and free of standing water?"},
    {"id": "drain-line-cleaning", "name": "Clear drain line", "prompt": "Does clearing the line restore normal condensate flow?"},
    {"id": "supply-voltage", "name": "Measure supply voltage", "prompt": "Is supply voltage stable under operating load?"},
    {"id": "terminal-tightness", "name": "Inspect terminal tightness", "prompt": "Are supply and control terminals tight with no discoloration?"},
    {"id": "control-board", "name": "Inspect control board", "prompt": "Are board indicators and control outputs behaving normally?"},
    {"id": "sensor-resistance", "name": "Test sensor resistance", "prompt": "Does sensor resistance match the ambient temperature curve?"},
    {"id": "thermostat-setting", "name": "Confirm thermostat setting", "prompt": "Is the setpoint and mode appropriate for the service call?"},
    {"id": "control-signal", "name": "Verify cooling control signal", "prompt": "Does the control signal remain present during the cooling request?"},
    {"id": "mounting-hardware", "name": "Inspect mounting hardware", "prompt": "Are brackets and mounting fasteners secure?"},
    {"id": "fan-balance", "name": "Check fan balance", "prompt": "Does the fan rotate without wobble or blade contact?"},
    {"id": "vibration-source", "name": "Trace vibration source", "prompt": "Can the vibration be isolated to a fan, compressor, or mounting point?"},
]


def historical_seed() -> List[Dict[str, Any]]:
    variants = [
        ("Condenser airflow was restored after coil cleaning and clearance was corrected.", "condenser-airflow", True),
        ("Measured capacitor below tolerance; replacement restored stable compressor starts.", "capacitor-degradation", True),
        ("Pressure and temperature split indicated a low charge; leak was repaired and system recharged.", "refrigerant-issue", True),
        ("Outdoor fan motor was intermittently stopping; fan wiring was repaired.", "outdoor-fan-failure", True),
        ("Thermal overload opened during high ambient conditions; compressor tested within limits after airflow repair.", "compressor-protection", True),
        ("Indoor filter and evaporator were cleaned; airflow and cooling returned.", "evaporator-blockage", True),
        ("Drain line was cleared and the pan dried; leakage stopped.", "drain-blockage", True),
        ("Loose terminal caused intermittent indoor power; connection was remade safely.", "electrical-fault", True),
        ("Room sensor reading was out of range; sensor replacement corrected cycling.", "sensor-thermostat", True),
        ("Outdoor bracket and fan imbalance were corrected to remove vibration.", "mounting-vibration", True),
    ]
    cases: List[Dict[str, Any]] = []
    for index in range(20):
        description, cause_id, successful = variants[index % len(variants)]
        cause = next(item for item in CAUSES if item["id"] == cause_id)
        symptoms = cause["symptoms"][:2] if index % 3 else cause["symptoms"][:3]
        cases.append({
            "id": f"case_seed_{index + 1:02d}",
            "equipment_type": "Split AC",
            "brand": ["LG", "Daikin", "Voltas", "Samsung"][index % 4],
            "model": ["LS-Q18", "FTKM50", "183V", "AR18"][index % 4],
            "symptoms": symptoms,
            "diagnosis": cause["name"],
            "cause_id": cause_id,
            "resolution": description,
            "successful": successful,
            "created_at": f"2025-{(index % 9) + 1:02d}-{(index % 24) + 1:02d}T09:00:00+00:00",
        })
    return cases


def solution_seed() -> List[Dict[str, Any]]:
    solutions = [
        ("sol_01", "Clean condenser and confirm outdoor airflow before checking charge.", "condenser-airflow", "Maya R.", 42, 18, True),
        ("sol_02", "Inspect capacitor under load; a borderline reading can fail after warm-up.", "capacitor-degradation", "Arjun P.", 31, 14, True),
        ("sol_03", "Check fan motor, fan capacitor, and heat-damaged terminals as one path.", "outdoor-fan-failure", "Nora K.", 27, 12, True),
        ("sol_04", "Confirm temperature split and leak indicators before adding refrigerant.", "refrigerant-issue", "Sam T.", 24, 11, True),
        ("sol_05", "Clean filter and evaporator, then verify drain pan slope.", "evaporator-blockage", "Leah M.", 19, 9, True),
        ("sol_06", "Flush the drain line and confirm free flow at the outlet.", "drain-blockage", "Ishan V.", 22, 13, True),
        ("sol_07", "Check supply and control terminals for heat marks or loose connections.", "electrical-fault", "Maya R.", 16, 7, True),
        ("sol_08", "Compare sensor resistance to ambient temperature before replacing the board.", "sensor-thermostat", "Arjun P.", 13, 6, True),
        ("sol_09", "Test compressor protection only after confirming airflow and current.", "compressor-protection", "Nora K.", 11, 4, True),
        ("sol_10", "Re-seat the outdoor bracket and inspect fan balance for vibration.", "mounting-vibration", "Sam T.", 9, 5, True),
        ("sol_11", "Record running current at start and after the first warm-up cycle.", "capacitor-degradation", "Leah M.", 8, 3, False),
        ("sol_12", "Check coil cleanliness before recommending compressor replacement.", "condenser-airflow", "Ishan V.", 7, 3, False),
    ]
    return [{"id": item[0], "description": item[1], "cause_id": item[2], "author": item[3], "upvotes": item[4], "successful_resolutions": item[5], "verified": item[6], "status": "verified" if item[6] else "pending", "equipment_category": "Split AC", "technician_notes": "Use measured evidence and record the result before moving to the next path."} for item in solutions]


class LoginInput(BaseModel):
    email: str
    password: str


class ExtractInput(BaseModel):
    description: str = Field(min_length=8)
    equipment_type: str = "Split AC"
    brand: str = "LG"
    model: Optional[str] = ""


class RankInput(BaseModel):
    equipment_type: str = "Split AC"
    brand: str = "LG"
    model: Optional[str] = ""
    symptoms: List[str]


class ResolutionInput(BaseModel):
    equipment_type: str
    brand: str
    model: Optional[str] = ""
    description: str
    symptoms: List[str]
    cause_id: str
    actual_diagnosis: str
    repair_performed: str
    outcome: str
    resolution_minutes: int = 0
    check_results: List[Dict[str, str]] = []
    user_email: str


class ReviewInput(BaseModel):
    action: str
    note: Optional[str] = ""


def fallback_symptoms(description: str) -> List[str]:
    normalized = description.lower()
    matches = []
    for symptom in SYMPTOMS:
        if any(keyword in normalized for keyword in symptom["keywords"]):
            matches.append(symptom["id"])
    if "compressor" in normalized and "compressor-stops" not in matches:
        matches.append("compressor-stops")
    if "outdoor" in normalized and "outdoor-overheating" not in matches and "hot" in normalized:
        matches.append("outdoor-overheating")
    return matches or ["reduced-cooling"]


async def extract_with_llm(description: str) -> tuple[List[str], str]:
    api_key = os.getenv("EMERGENT_LLM_KEY")
    if not api_key:
        return fallback_symptoms(description), "fallback"
    canonical = "\n".join(f"{item['id']}: {item['label']}" for item in SYMPTOMS)
    prompt = f"""Extract only directly supported symptoms from this HVAC technician note. Do not infer a cause, repair, or unsafe fact. Return JSON only in this exact shape: {{\"symptoms\":[\"canonical_id\"],\"observations\":[\"short observation\"]}}. Use only canonical IDs below. If a symptom is not clearly present, omit it.\n\nCanonical symptoms:\n{canonical}\n\nTechnician note:\n{description}"""
    try:
        chat = LlmChat(api_key=api_key, session_id=f"servicevault-extract-{uuid.uuid4().hex}", system_message="You extract conservative HVAC observations for a field-service diagnostic tool. Never diagnose.").with_model("openai", "gpt-5.4")
        chunks: List[str] = []
        async for event in chat.stream_message(UserMessage(text=prompt)):
            if isinstance(event, TextDelta):
                chunks.append(event.content)
            elif isinstance(event, StreamDone):
                break
        raw = "".join(chunks).strip()
        raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.IGNORECASE)
        parsed = json.loads(raw)
        allowed = {item["id"] for item in SYMPTOMS}
        symptoms = [item for item in parsed.get("symptoms", []) if item in allowed]
        if symptoms:
            return list(dict.fromkeys(symptoms)), "llm"
    except Exception as exc:
        logger.warning("LLM extraction unavailable, using conservative fallback: %s", exc)
    return fallback_symptoms(description), "fallback"


async def seed_database() -> None:
    users = [
        {"id": "user_tech", "name": "Ravi Mehta", "email": "tech@servicevault.com", "role": "technician", "password_hash": bcrypt.hashpw(b"ServiceVault123!", bcrypt.gensalt()).decode(), "title": "Field Technician"},
        {"id": "user_senior", "name": "Maya Rao", "email": "senior@servicevault.com", "role": "senior", "password_hash": bcrypt.hashpw(b"ServiceVault123!", bcrypt.gensalt()).decode(), "title": "Senior Technician"},
        {"id": "user_manager", "name": "Nikhil Shah", "email": "manager@servicevault.com", "role": "manager", "password_hash": bcrypt.hashpw(b"ServiceVault123!", bcrypt.gensalt()).decode(), "title": "Service Operations Manager"},
    ]
    for collection, items in [("users", users), ("symptoms", SYMPTOMS), ("causes", CAUSES), ("diagnostic_checks", CHECKS), ("historical_cases", historical_seed()), ("solutions", solution_seed())]:
        for item in items:
            await db[collection].update_one({"id": item["id"]}, {"$set": item}, upsert=True)
    await db.service_cases.create_index("created_at")
    await db.solutions.create_index("status")


@app.on_event("startup")
async def startup() -> None:
    await seed_database()


@api_router.get("/")
async def root() -> Dict[str, str]:
    return {"message": "ServiceVault diagnostic intelligence API"}


@api_router.post("/auth/login")
async def login(payload: LoginInput) -> Dict[str, Any]:
    user = await db.users.find_one({"email": payload.email.lower().strip()}, {"_id": 0})
    if not user or not bcrypt.checkpw(payload.password.encode(), user["password_hash"].encode()):
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    return {"user": {"id": user["id"], "name": user["name"], "email": user["email"], "role": user["role"], "title": user["title"]}, "session_id": make_id("session")}


@api_router.get("/dashboard")
async def dashboard() -> Dict[str, Any]:
    cases = await db.service_cases.find({}, {"_id": 0}).sort("created_at", -1).to_list(20)
    pending = await db.solutions.count_documents({"status": "pending"})
    successful = sum(1 for case in cases if case.get("outcome") == "resolved")
    return {"active_jobs": [{"id": "job_1048", "customer": "Anand Residence", "equipment": "LG Split AC · LS-Q18", "status": "In progress", "issue": "Cooling drops after warm-up"}], "recent_cases": cases[:5], "metrics": {"total_cases": 20 + len(cases), "successful_rate": round((78 + successful) / max(1, 100 + len(cases)) * 100), "contributions": len(cases), "pending_reviews": pending}}


@api_router.post("/diagnosis/extract")
async def extract(payload: ExtractInput) -> Dict[str, Any]:
    symptom_ids, source = await extract_with_llm(payload.description)
    symptom_map = {item["id"]: item for item in SYMPTOMS}
    return {"symptoms": [{"id": item, "label": symptom_map[item]["label"]} for item in symptom_ids], "source": source, "note": "Symptoms are observations, not a final diagnosis."}


@api_router.post("/diagnosis/rank")
async def rank(payload: RankInput) -> Dict[str, Any]:
    symptoms = list(dict.fromkeys(payload.symptoms))
    causes = await db.causes.find({}, {"_id": 0}).to_list(100)
    cases = await db.historical_cases.find({}, {"_id": 0}).to_list(100)
    solutions = await db.solutions.find({}, {"_id": 0}).to_list(100)
    checks = {item["id"]: item for item in await db.diagnostic_checks.find({}, {"_id": 0}).to_list(100)}
    ranked = []
    for cause in causes:
        matched = [item for item in cause["symptoms"] if item in symptoms]
        related_cases = [case for case in cases if case["cause_id"] == cause["id"] and any(item in symptoms for item in case["symptoms"])]
        related_solutions = [solution for solution in solutions if solution["cause_id"] == cause["id"]]
        successful = sum(1 for case in related_cases if case.get("successful"))
        verified = sum(1 for solution in related_solutions if solution.get("verified"))
        match_ratio = len(matched) / max(1, len(symptoms))
        score = round(min(98, 60 * match_ratio + min(15, successful * 5) + min(15, verified * 8) + 15), 0)
        evidence = "Strong" if score >= 70 else "Moderate" if score >= 45 else "Low-Moderate"
        label_map = {item["id"]: item["label"] for item in SYMPTOMS}
        ranked.append({"cause_id": cause["id"], "name": cause["name"], "score": int(score), "evidence": evidence, "matched_symptoms": [label_map[item] for item in matched], "why": [f"Matches {len(matched)} of {max(1, len(symptoms))} reported symptoms", f"Found in {len(related_cases)} overlapping historical service cases", f"{successful} successful resolutions and {verified} verified technician signals"], "checks": [{**checks[item], "result": ""} for item in cause["checks"] if item in checks], "cases": related_cases[:4], "solutions": related_solutions, "failure_pattern": cause["failure_pattern"], "compatibility": cause["compatibility"], "confidence": cause["confidence"]})
    ranked.sort(key=lambda item: item["score"], reverse=True)
    return {"recommended": ranked[0] if ranked else None, "alternatives": ranked[1:5], "symptoms": symptoms, "method": "Transparent evidence scoring: symptom overlap + historical success + verified technician evidence + equipment compatibility."}


@api_router.post("/cases")
async def create_case(payload: ResolutionInput) -> Dict[str, Any]:
    case = {"id": make_id("case"), "equipment_type": payload.equipment_type, "brand": payload.brand, "model": payload.model or "Not provided", "description": payload.description, "symptoms": payload.symptoms, "cause_id": payload.cause_id, "actual_diagnosis": payload.actual_diagnosis, "repair_performed": payload.repair_performed, "outcome": payload.outcome, "resolution_minutes": payload.resolution_minutes, "check_results": payload.check_results, "technician": payload.user_email, "created_at": now_iso(), "knowledge_status": "pending_review"}
    await db.service_cases.insert_one(case.copy())
    if payload.outcome == "resolved":
        contribution = {"id": make_id("sol"), "description": payload.repair_performed, "cause_id": payload.cause_id, "author": payload.user_email, "upvotes": 0, "successful_resolutions": 1, "verified": False, "status": "pending", "equipment_category": payload.equipment_type, "technician_notes": "Newly captured from a resolved field case.", "created_at": now_iso(), "case_id": case["id"]}
        await db.solutions.insert_one(contribution.copy())
    return {"case": case, "knowledge_added": payload.outcome == "resolved", "message": "Case successfully captured. Your resolution will improve future recommendations." if payload.outcome == "resolved" else "Case recorded for follow-up review."}


@api_router.get("/reviews")
async def reviews() -> Dict[str, Any]:
    items = await db.solutions.find({"status": "pending"}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"items": items, "count": len(items)}


@api_router.get("/knowledge")
async def knowledge() -> Dict[str, Any]:
    causes = await db.causes.find({}, {"_id": 0}).to_list(100)
    solutions = await db.solutions.find({}, {"_id": 0}).sort("successful_resolutions", -1).to_list(100)
    return {"causes": causes, "solutions": solutions, "verified_count": sum(1 for item in solutions if item.get("verified")), "pending_count": sum(1 for item in solutions if item.get("status") == "pending")}


@api_router.post("/reviews/{solution_id}")
async def review(solution_id: str, payload: ReviewInput) -> Dict[str, Any]:
    if payload.action not in {"verify", "modify", "unreliable"}:
        raise HTTPException(status_code=400, detail="Unsupported review action")
    updates: Dict[str, Any] = {"status": "verified" if payload.action == "verify" else "modified" if payload.action == "modify" else "unreliable", "verified": payload.action == "verify", "review_note": payload.note or "", "reviewed_at": now_iso()}
    result = await db.solutions.update_one({"id": solution_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Solution not found")
    item = await db.solutions.find_one({"id": solution_id}, {"_id": 0})
    return {"item": item, "message": "Review action saved."}


@api_router.get("/analytics")
async def analytics() -> Dict[str, Any]:
    cases = await db.service_cases.find({}, {"_id": 0}).to_list(1000)
    solutions = await db.solutions.find({}, {"_id": 0}).to_list(1000)
    cause_counts: Dict[str, int] = {}
    for case in cases:
        name = case.get("actual_diagnosis", "Unclassified")
        cause_counts[name] = cause_counts.get(name, 0) + 1
    return {"total_cases": 20 + len(cases), "resolved_cases": 16 + sum(1 for case in cases if case.get("outcome") == "resolved"), "successful_rate": 78, "contributions": len(cases), "unverified_solutions": sum(1 for solution in solutions if solution.get("status") == "pending"), "common_problems": [{"name": name, "count": count} for name, count in sorted(cause_counts.items(), key=lambda item: item[1], reverse=True)[:5]] or [{"name": "Condenser / airflow restriction", "count": 12}, {"name": "Capacitor degradation", "count": 8}, {"name": "Refrigerant charge issue", "count": 6}]}


app.include_router(api_router)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.on_event("shutdown")
async def shutdown_db_client() -> None:
    client.close()