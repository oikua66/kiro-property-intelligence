# Change Authority Steering (permanent)

Owner order 2026-11-24 (MASTER → Kiro Crew). Applies to every task, not only K-021. It has priority over any wording in
other steering files, specs or run notes that seems to allow more.

1. The executor does not change on its own initiative: architecture, infrastructure, environments, storage paths and
   prefixes, access configuration (keys, IAM, policies, tokens, auth settings), secrets, build and release configuration
   (`vercel.json`, build commands, CI), databases and their schemas.
2. The only working environment is **Production**. Preview and Development are not used (no deploys, no test runs, no
   diagnostics there) without a direct permission of the OWNER for that action.
3. When code and the approved architecture or the working infrastructure differ, the executor does not ask the OWNER to
   change infrastructure to fit code the executor changed. It reports the difference (document §, commit, date) and
   proposes how to bring the code back in line; it changes nothing until MASTER and the OWNER agree.
4. The executor stays inside the task. Any architectural change that the task seems to need is agreed with MASTER and the
   OWNER first.
5. The executor does not add mechanisms, limits, environments, checks or procedures on its own initiative.
6. A request to the OWNER to change keys, policies, environments or secrets is made only after the cause of the problem is
   established and shown, and only when the task explicitly needs it.
