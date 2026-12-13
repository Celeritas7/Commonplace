// Reviewed mappings for the exact F1 and assigned-practice rubric v1
// emitters. The labels and order are mismatch guards, never inferred IDs.
// Changing a released criterion's meaning requires a new rubric/map.
const formula = [
  ["requested-formula", "Correct function and B2:B4 range"],
  ["valid-calculation", "Valid calculation for the entered formula"],
];
const assigned = [
  ["original-b2", "B2 retains the original value"],
  ["matched-original-b2", "B3 matches the original B2"],
  ["original-b4", "B4 retains the original value"],
  ["sum-range", "SUM formula uses B2:B4"],
];
const maps = {
  "formula-foundations@1": {
    guided: formula,
    independent: [...formula, ["original-inputs", "Original exercise inputs preserved"]],
  },
  "assigned-practice@1": {
    "guided-sum-v1": [assigned[0], ["original-b3", "B3 retains the original value"], ...assigned.slice(2)],
    "independent-match-v1": assigned,
    "independent-format-v1": [
      ["heading-bold", "A1 is bold"],
      ["heading-fill", "A1 has yellow fill"],
      ["heading-border", "A1 has borders"],
      ["original-inputs", "All original numeric values preserved"],
    ],
    "independent-copy-v1": [...assigned, ["observed-copy-paste", "Used Ribbon Copy B2 and Paste B3"]],
  },
};

// Only a contemporaneous result from a pinned evaluator is intended for this
// adapter. Never use it to invent an original grade for historical attempts.
export function mapRecordedCriteria(rubric, activity, grade) {
  if (!rubric || Object.getPrototypeOf(rubric) !== Object.prototype ||
      Object.keys(rubric).length !== 2 || typeof rubric.id !== "string" ||
      rubric.version !== 1 || typeof activity !== "string")
    throw Error("Exact supported rubric and activity required.");
  const key = rubric.id + "@" + rubric.version;
  if (!Object.hasOwn(maps, key) || !Object.hasOwn(maps[key], activity))
    throw Error("Unsupported criterion map.");
  const expected = maps[key][activity];
  if (!grade || !Array.isArray(grade.criteria) || grade.criteria.length !== expected.length ||
      Object.keys(grade.criteria).length !== expected.length)
    throw Error("Recorded criterion shape mismatch.");
  const criteria = expected.map(([criterion_id, label], index) => {
    const item = grade.criteria[index];
    if (!item || Object.getPrototypeOf(item) !== Object.prototype ||
        Object.keys(item).length !== 2 || item.label !== label || typeof item.passed !== "boolean")
      throw Error("Recorded criterion does not match released rubric.");
    return { criterion_id, passed: item.passed };
  });
  const score = criteria.filter(item => item.passed).length;
  if (grade.score !== score || grade.maxScore !== expected.length ||
      grade.passed !== (score === expected.length))
    throw Error("Recorded score mismatch.");
  return { map_version: 1, rubric: { id: rubric.id, version: rubric.version }, activity,
    score: grade.score, max_score: grade.maxScore, passed: grade.passed, criteria };
}

// Read the previously recorded map, without rerunning the rubric. A map's
// score must agree with its recorded flags and exact released criterion IDs.
export function validateMappedCriteria(input, rubric, activity) {
  const expected = maps[rubric.id + "@" + rubric.version];
  if (!expected || !Object.hasOwn(expected, activity) || !input ||
      Object.getPrototypeOf(input) !== Object.prototype ||
      Object.keys(input).sort().join(",") !== "activity,criteria,map_version,max_score,passed,rubric,score" ||
      input.map_version !== 1 || input.activity !== activity ||
      !input.rubric || Object.getPrototypeOf(input.rubric) !== Object.prototype ||
      Object.keys(input.rubric).sort().join(",") !== "id,version" ||
      input.rubric.id !== rubric.id || input.rubric.version !== rubric.version ||
      !Array.isArray(input.criteria) || input.criteria.length !== expected[activity].length)
    throw Error("Unsupported recorded criterion map.");
  const grade = {score:input.score,maxScore:input.max_score,passed:input.passed,
    criteria:input.criteria.map((c,i)=>{
      const [id,label]=expected[activity][i];
      if (!c || Object.getPrototypeOf(c) !== Object.prototype ||
          Object.keys(c).sort().join(",") !== "criterion_id,passed" ||
          c.criterion_id !== id || typeof c.passed !== "boolean")
        throw Error("Recorded criterion identity mismatch.");
      return {label,passed:c.passed};
    })};
  return mapRecordedCriteria(rubric,activity,grade);
}
