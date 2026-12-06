import test from "node:test";
import assert from "node:assert/strict";
import { parsePracticeQuestions } from "../components/dashboard/practice-quiz";

test("PracticeQuiz Parser: parses numbered MCQs with a-d options, answers, explanations, and short answer questions", () => {
  const sample = `
**Multiple Choice Questions:**

1. What frequency band characterizes Sharp-Wave Ripples (SWRs)?
a) 10-30 Hz
b) 40-80 Hz
c) 150-250 Hz
d) 400-600 Hz
Answer: c) 150-250 Hz
Explanation: SWRs occur at 150-250 Hz during slow-wave sleep.

2. Which framework claims episodic memories retain permanent hippocampal indices?
a. Standard Consolidation Theory
b. Multiple Trace Theory
c. Hebbian Pruning
d. Cortical Reset Model
Correct Answer: b

**Short Answer Questions:**

3. Why does the neocortex learn statistical patterns slowly?
Answer: Slow updates prevent catastrophic interference with existing representations.

4. Explain the functional role of replay during quiet wakefulness.
`;

  const parsed = parsePracticeQuestions(sample);
  assert.equal(parsed.length, 4);

  assert.equal(parsed[0].type, "mcq");
  assert.equal(parsed[0].number, 1);
  assert.equal(parsed[0].options.length, 4);
  assert.equal(parsed[0].correctLetter, "c");
  assert.match(parsed[0].explanation || "", /150-250 Hz/);

  assert.equal(parsed[1].type, "mcq");
  assert.equal(parsed[1].correctLetter, "b");
  assert.equal(parsed[1].options[1].text, "Multiple Trace Theory");

  assert.equal(parsed[2].type, "short");
  assert.match(parsed[2].answerText || "", /catastrophic interference/);

  assert.equal(parsed[3].type, "short");
  assert.equal(parsed[3].options.length, 0);
});

test("PracticeQuiz Parser: supports trailing Answer Key section", () => {
  const sample = `
1. Which organelle generates ATP via oxidative phosphorylation?
a) Nucleus
b) Mitochondrion
c) Golgi apparatus
d) Ribosome

### Answer Key
1. b) Mitochondrion - The inner mitochondrial membrane hosts the electron transport chain.
`;
  const parsed = parsePracticeQuestions(sample);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].type, "mcq");
  assert.equal(parsed[0].correctLetter, "b");
  assert.match(parsed[0].explanation || "", /electron transport chain/);
});

test("PracticeQuiz Parser: returns empty array cleanly for unstructured text", () => {
  assert.deepEqual(parsePracticeQuestions(""), []);
  assert.deepEqual(parsePracticeQuestions("Just a plain paragraph of prose."), []);
});
