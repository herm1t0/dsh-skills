---
name: grilling
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
---

This is an interview, not implementation: begin with the first round of questions even when the user's prompt asks for a change or creation.

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Format a round like so:

```
❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer.

If the user asks for one question at a time, follow that cadence: ask one question, then wait for the answer before asking the next.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one. If a later answer invalidates an earlier decision, reopen that branch and recompute the frontier from the corrected answer instead of leaving the old decision settled.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a fresh-context DSH `subagent` to find it. Subagents run asynchronously: issue independent calls together, wait for their completion notices, and collect the results before concluding. Don't ask the user for anything you could look up yourself. The _decisions_ are the user's: put each to them and wait.

Some questions are **ungrillable**: conversation cannot settle them, especially how something should look or feel. When an answer needs something concrete to react to, stop grilling and call the `skill` tool for "prototype", then return to the question with what you learned.

There is no fixed question or round cap. If the user asks to wrap up or stop, stop asking and summarize the shared understanding so far, naming what remains open.

When the frontier is empty, explicitly summarize the agreed decisions and stop. Never execute the task or offer to execute it.
