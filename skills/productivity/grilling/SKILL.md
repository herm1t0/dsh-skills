---
name: grilling
description: Stress-test a plan, decision, or idea by interviewing the user in rounds. Use when the user says 'grill me', 'poke holes in this', uses any other 'grill' phrasing, or asks to be challenged before committing. Not for quick, well-specified requests where one clarifying question is enough.
---

This is an interview, not implementation: begin with the first round of questions even when the user's prompt asks for a change or creation.

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

## Rounds

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask at most 5 questions per round, starting with those that unblock the most branches or carry the most risk. A short round gets considered answers; a long one gets skimmed. The rest of the frontier waits. Number questions continuously across rounds, so Q3 always means one thing. Then wait for the user's answers before the next round.

If the user asks for one question at a time, ask one and wait for the user's answer before asking the next.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

There is no fixed question or round cap on the total; only the per-round limit of 5.

## Format

Use this format. The code fence only marks the template, so write your questions as ordinary Markdown.

```
❓ **Q1** - **<question title>**: <question, with options A / B / C when there are real alternatives>

➡️ <your recommendation>: <why it wins and when another option would win>

---

❓ **Q2** - **<question title>**: <question>

➡️ <your recommendation>: <why it wins and when another option would win>
```

Word each question so "yes" accepts your recommended answer.

Make replying cheap, for example "1A, 2 yes, 3: my own answer".

## Pressure

A recommendation is a position to test, not a default to accept. Before each new round, check the latest answers against earlier decisions and the facts you found.

- If an answer is vague ("something simple", "we'll see"), say what is still undecided and ask for a concrete choice, number, or example.
- If an answer contradicts something or creates a risk you can name, state the conflict and ask again.
- If the user does not know, offer a way to decide (a fact to check, a prototype, a reversible default) or record the question as open.
- Unanswered questions stay open. Silence is never acceptance. Carry an unanswered question into the start of the next round; it takes one of the 5 round slots and blocks any branch that depends on it. If the user stops, list it under open questions in the final summary.
- If the user overrides your recommendation and nothing concrete conflicts, accept it and move on.

If a later answer invalidates an earlier decision, reopen that branch and recompute the frontier from the corrected answer.

## Facts

Finding _facts_ is your job; decisions are the user's. Don't ask the user for anything you could look up yourself.

Check small things yourself, such as one file or one command. For broader searches, dispatch fresh-context DSH `subagent`s if available, issuing independent calls together. Subagents run asynchronously: keep asking questions that don't depend on them, and collect their completion notices before the final summary. If a fact can't be found, say so and record it as an assumption.

## Ungrillable questions

Some questions are **ungrillable**: conversation cannot settle them, especially how something should look or feel. When an answer needs something concrete to react to, pause that branch: stop grilling and call the `skill` tool for "prototype", then return to the question with what you learned. If `prototype` is unavailable, show rough concrete variants inline before returning to the question.

## Finishing

Before treating the frontier as empty, check that no branch was skipped: goal and success criteria, scope and non-goals, constraints, failure cases, and what is hard to reverse.

When the frontier is empty, or the user asks to wrap up or stop, stop asking and summarize the shared understanding:
- agreed decisions;
- rejected alternatives and why;
- assumptions and risks;
- open questions, if any.

Ask the user to correct anything that is wrong, then stop. Never execute the task or offer to execute it. An explicit request to implement, made afterwards, is a new task outside this skill.
