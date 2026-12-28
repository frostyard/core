---
name: frostyard-plan-project
description: Turn a fuzzy multi-step or multi-repo goal into an approved plan and a task graph that agents can deliver one pull request at a time — a socratic interview first, decisions as asks anchored to plan sections, evidence-shaped acceptance criteria, release tasks at version boundaries, Brian's approval of one exact revision, then delivery and a whole-plan verification. Use whenever asked to plan a project, break a large feature into sequenced work, run a plan thread's planning session, or set up cross-repository work.
---

# Plan a project into an approved task graph

A plan turns one goal into settled decisions and a graph of bounded tasks
before any work starts. Keep the plan, decisions, and task graph in a
versioned document. Brian approves one exact revision in writing.

Done looks like: every question that changes the shape was answered and
written back into the plan; the graph is valid (below); Brian approved that
exact revision; each task ended as a merged pull request or "no change" with
evidence; and the whole-plan verification passed.

## Steps

1. **Interview first, one question at a time, no drafting yet.** Ask, wait,
   follow up; never send a questionnaire. Cover:
   - the outcome, and why now;
   - non-goals, asked explicitly (a step that exists "in case" is cut here);
   - the observable evidence that means the whole project is done;
   - the repositories touched, their owners, and for every producer and
     consumer pair: does the consumer use the producer **at a version
     boundary** (a release tag, a published module, a pinned package) or
     **from `main`** (a merge is enough)?
   - what is decided and what is open; anything open enough to change the
     shape is resolved now, not deferred into a task;
   - the risky seams, where a discovery would invalidate later tasks: they
     go first;
   - absolute dates for anything relative.

2. **Write the plan in sections.** One section per subject (goal and
   non-goals, design, each risky seam, rollout, done-evidence), each with a
   stable heading. Include sections for decisions and the task graph so
   both are part of the revision Brian reviews.

3. **Anchor each open question to its section.** One decision per
   question, with 2 to 6 options and up to 5 criteria to weigh them. Put
   the recommended option first and say why. Record each answer in the
   section it settles. If an expert view would help, ask 1 to 3 reviewers
   to give read-only feedback before settling the question. Resolve
   Brian's comments in the same document. A decision that binds more than
   one repository and outlives the plan becomes an ADR task (see the
   frostyard-write-adr skill).

4. **Draft the task graph.** For each task: an id (`t1`,
   `t2`, …), a one-line title, the **agent who owns the repository**, the
   repository, 1 to 8 acceptance lines, and its deps. Rules that make a
   graph deliverable:
   - **One task is one pull request in one repository.** Work in 2
     repositories is 2 tasks. A task too big to review alone is split.
   - **Acceptance lines are evidence**, things a verifier can observe from
     the merged result: a named check passing, a file or behaviour present, a
     published tag, a measured value. Never intentions ("works well"). They
     are the contract the verification checks; the task's instructions are
     advisory, because the code will have moved when the task runs.
   - **A version-boundary edge gets 2 tasks** in the producing repository,
     because a task with a pull request is done when the pull request
     merges, not when a tag exists:
     - a **release-preparation task** (a pull request: notes, version
       proposal, anything the repository's release process needs);
     - a **release-observation task** with no pull request, depending on
       the preparation task. Its acceptance line is the published release
       ("Brian tagged vX.Y.Z; the release workflow is green"). Its agent
       asks Brian to tag, then records the release URL and the run URL in
       the plan once the release exists.

     Every consumer that pins the version depends on the observation task.
     A merge alone never satisfies a consumer that pins a version.
   - **Deps form no cycle,** every dep is a task of the same graph, and the
     graph has 1 to 30 tasks. A plan with no code has 1 check task that ends
     as "no change" with evidence.
   - Agents never tag, release, merge, approve, or change settings or
     secrets: a task whose acceptance needs one of those names Brian's step
     in its acceptance line ("Brian tagged vX.Y.Z") and the agent prepares
     it.
   - An org-wide plan also records its phases in core `docs/plans/` (from
     its TEMPLATE, with "Done when" lines and links to the design docs and
     specs each phase implements). Make that a task.

5. **Hunt the gaps before Brian does.** Any task without observable
   acceptance? An edge whose satisfier is ambiguous (merge or release)? A
   task bigger than one pull request? A task given to an agent who does not
   own its repository? A cycle? Fix what you find.

6. **Ready, then approval.** Send Brian the exact plan revision and its
   graph only when every question and review comment is settled in the
   document, all consultations are complete, and the graph is valid. Do
   not assign work until Brian approves that revision in writing.

7. **Delivery.** The lead assigns tasks to their owners once their
   dependencies are done. Record the merged pull request for each task,
   or record "no change" with the files, lines, commands, and output that
   show the acceptance criteria are already met. Keep each task to one
   pull request.

8. **Scope change.** When a task finds that the approved plan is wrong,
   record the reason and which tasks must stop. Revise the plan and get
   Brian's written approval before resuming affected work. Completed
   tasks carry over only if their ids, owners, acceptance criteria, and
   dependencies are unchanged.

9. **Whole-plan verification.** When every task is done, the lead runs a
   cross-review of the whole set against the approved revision and every
   task's acceptance lines. Choose a reviewer from a different model family
   than the coders'. Run 1 review and at most 3 re-reviews, then record the
   result in the plan, one entry per task. A failed task returns for repair;
   a pass closes the plan.

## Pitfalls

- **Writing instructions as if earlier tasks already landed.** Say "after
  t2 merges, …" and keep the acceptance lines load-bearing.
- **A version-consumer edge with no release-observation task:** the
  consumer either waits for a tag nobody planned, or, if it depends only on
  the preparation PR, starts before the release exists.
- **A decision buried in prose.** If Brian has to choose, pose a question
  with options in the relevant section.
- **An answer not written back.** Treat the question as open until the
  answer is in the plan.
- **Skipping the interview** and generating the plan in one shot: the gaps
  it fills (non-goals, version boundaries, risky seams) come back as stalled
  tasks later.
- **One task, two repositories,** or a task for an agent who does not own
  the repository: the delegation is refused.
