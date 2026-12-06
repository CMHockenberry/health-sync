// Starter libraries. Everything here is editable in Setup; nothing is a medical claim — it is just a
// broad checklist so the body scan can jog your memory about things you might not think to log.
export const SYMPTOM_GROUPS = [
  { id: "head", label: "Head & brain", items: ["Headache", "Brain fog", "Dizziness", "Light sensitivity", "Trouble concentrating", "Memory slips"] },
  { id: "energy", label: "Energy & sleep", items: ["Fatigue", "Afternoon crash", "Restless sleep", "Night waking", "Racing mind", "Weak / shaky"] },
  { id: "gut", label: "Gut", items: ["Nausea", "Heartburn", "Bloating", "Diarrhea", "Constipation", "Stomach cramping", "Low appetite", "Cravings"] },
  { id: "body", label: "Muscles & joints", items: ["Muscle tension", "Lower back pain", "Joint pain", "Neck / shoulder tension", "Restless legs"] },
  { id: "chest", label: "Heart, chest & breathing", items: ["Palpitations", "Shortness of breath", "Wheezing / cough", "Chest tightness"] },
  { id: "allergy", label: "Allergy & skin", items: ["Runny nose", "Congestion", "Itchy skin", "Hives / rash", "Swelling"] },
  { id: "mood", label: "Mood & nerves", items: ["Anxiety", "Low mood", "Irritability", "Overwhelm"] },
  { id: "hormone", label: "Hormonal", items: ["Hot flashes", "Night sweats", "Breast tenderness", "Bladder urgency"] },
];
// Pre-selected for a new library: the ones already in your log, plus a few common ones.
export const DEFAULT_SYMPTOMS = ["Headache", "Brain fog", "Fatigue", "Nausea", "Heartburn", "Bloating", "Diarrhea", "Muscle tension", "Lower back pain", "Runny nose", "Anxiety", "Restless sleep"];
export const DEFAULT_HABITS = [
  { name: "Water", kind: "count", unit: "glasses" }, { name: "Caffeine", kind: "count", unit: "cups" },
  { name: "Morning pages", kind: "toggle" }, { name: "Breathwork", kind: "toggle" }, { name: "Walk outside", kind: "toggle" },
  { name: "Read before bed", kind: "toggle" }, { name: "Movement / workout", kind: "toggle" }, { name: "Alcohol", kind: "count", unit: "drinks" },
];
export const DEFAULT_FOOD_TAGS = ["Dairy", "Gluten", "Alcohol", "Sugar / sweets", "Fried / greasy", "Spicy", "Late meal", "Skipped meal", "Ultra-processed", "Big meal"];
export const MED_GROUPS = [{ id: "morning", label: "Morning" }, { id: "evening", label: "Evening" }, { id: "weekly", label: "Weekly / injection" }, { id: "asNeeded", label: "As needed" }];
export const MOOD_ROWS = [
  { key: "mood", label: "Mood", faces: ["😣", "🙁", "😐", "🙂", "😊"] },
  { key: "energy", label: "Energy", faces: ["🪫", "😴", "😶", "⚡", "🚀"] },
  { key: "stress", label: "Stress", faces: ["😌", "🙂", "😐", "😬", "🤯"] },
];
export const SEVERITY = [
  { v: 0, label: "None", color: "#9AA093" }, { v: 1, label: "Mild", color: "#C98A3B" },
  { v: 2, label: "Moderate", color: "#C9763E" }, { v: 3, label: "Severe", color: "#B8615B" },
];
export function seedConfig(oldMedList = []) {
  return {
    version: 2,
    symptoms: [...DEFAULT_SYMPTOMS],
    habits: DEFAULT_HABITS.map((h) => ({ ...h })),
    foodTags: [...DEFAULT_FOOD_TAGS],
    // old med list carried over; everything starts in "morning" — sort them in Setup (one tap each)
    meds: oldMedList.map((m) => ({ id: m.id, name: m.name, dose: m.dose || "", isSupplement: !!m.isSupplement, group: "morning" })),
  };
}
