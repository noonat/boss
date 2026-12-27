# Plan homes

Ratchet's plans live in a plan home, which is a folder in some repository. This
document covers how Boss knows which repositories hold plans, how a workspace
gets the right ones, and how changes to them are shared.
[overview.md](overview.md) gives the reasons for keeping plans apart from code.
Ratchet's requirements define the plan file itself.

## Repositories that hold plans

### HOME-1. A repository's `plans` setting says where its plans are

**Requirement.** A repository in the list (REPO-1) holds plans when it has a
`plans` object:

| Key | Meaning |
| --- | --- |
| `folder` | The folder that holds the projects, from the repository's root. The default is the root. |
| `with_code` | Required. `true` when the repository also holds code, and `false` when it holds only plans. |
| `project_branches` | An object that maps a project's name to its project branch (HOME-5) |
| `project_code` | An object that maps a project's name to its code repositories, for the runner (SET-3) |

With `with_code` set to `false`, the repository is a **plan repository**, and
its changes follow HOME-4. With `true`, plans are part of the code's changes:
they are on the workspace branch, and are reviewed, approved and landed with the
code.

Each folder directly inside `folder` is a **project**, unless its name starts
with a dot. When `folder` itself has plans directly in it, it is one project,
named `.`, and its subfolders belong to that project.

**Reason.** Boss treats plan changes and code changes differently, because one
needs approval to land and the other does not. It must not guess which one a
repository holds, because a wrong guess could push code that nobody approved. So
`with_code` has no default. A workspace keeps the value it was created with, so
a later change affects new workspaces only.

`folder` is for a repository of plans shared by a team, where each member has a
folder. Without it, every project would be written as `sam/export` instead of
`export`.

**Acceptance.**
- With `"plans": {"folder": "sam", "with_code": false}`, the folder `sam/export`
  is the project `export`, and `lee/billing` is not listed.
- A repository with no `plans` object is refused where a project is expected,
  and the error names the setting. A `plans` object with no `with_code` is an
  error.
- With plans directly in `folder` and finished ones in `done/`, there is one
  project, `.`, and `done` is not another.
- With `with_code` set to `true`, a changed plan file is part of the approval
  for that repository.

## Plans in a workspace

### HOME-2. A workspace belongs to one project

**Requirement.** `boss workspace create <name> --project <repository>:<project>`
adds the repository to the workspace, and writes the project's folder to `plans`
in the workspace's `ratchet.json` (Ratchet's DIS-4). When only one repository in
the list holds plans, `--project <project>` is enough. When the project's folder
does not exist, Boss creates it and says so.

A plan can depend on one in another project (Ratchet's ORD-8). `--also
<project>` adds that project's folder to `plans` as well, and can be repeated.
It changes nothing else: the workspace still belongs to the first project. Both
projects have to be in the same repository.

A workspace may have a plan repository and no code, for writing plans. It may
also have no plans.

`boss workspace project <repository>:<project>` changes the project later, and
`boss workspace project --none` removes the setting. Boss refuses the change
when the two projects have different targets (HOME-5), and says to create
another workspace. In a plan repository, it also refuses when the worktree has
uncommitted files, or commits that are not on their target yet.

**Reason.** Ratchet's commands act on the plans in `ratchet.json`. With one
project there, `ratchet list` in a workspace shows the work it was made for. The
whole plan repository is still in the worktree, so an agent can read the other
projects.

Ratchet looks for a dependency only among the plans in `ratchet.json`, and
treats one it cannot find as not met (Ratchet's ORD-9). Without `--also`, a plan
that depends on another project's plan could never start.

Creating a missing folder is how a project starts. The message is there because
a mistyped name would create one too.

**Acceptance.**
- After `boss workspace create export --project plans:billing --repo api`,
  `ratchet list` from inside `api` shows the plans in `billing` and no others.
- With one repository of plans in the list, `--project billing` does the same.
- With two, `--project billing` is refused, and the error lists both.
- A plan in `billing` that depends on a finished plan in `accounts` can start in
  a workspace created with `--also accounts`.
- Changing the project while a plan commit is not pushed is refused.

**Rejected.**
- **A link to one shared checkout of the plans.** In one tool, every workspace
  used the same checkout. It was on one project's branch, so agents of other
  projects read old plans, and their commits went to the wrong branch.
- **A worktree with only the project's folder**, by git's sparse checkout. Plans
  are small text files, so it saves little, and it hides the plans that others
  refer to.

### HOME-3. A plan can choose the repositories

**Requirement.** `boss workspace create <name> --plan <repository>:<path>` takes
one plan, with the path starting at the project's folder, such as
`billing/014-export.md`. It works as `--project` does for that plan's project,
and also adds every repository in the plan's `repos` (Ratchet's FMT-2). `--repo`
adds more. When the plan depends on plans in other projects of the repository,
Boss adds those projects as `--also` does, and follows their own dependencies
too.

Boss reads the plan at the latest fetched commit of its target. It refuses,
before it creates anything, when the plan is not there, when Ratchet cannot read
it, or when it names a repository that is not in the list. When the plan is not
there, the error says that a plan has to be pushed first.

When the plan waits on another plan that is not ready to land in the fetched
copy, Boss creates the workspace and says which plan it waits on. The message
explains `--on`, for work that exists in another workspace (WORK-4).

**Reason.** The plan already lists the repositories that its gates need, and a
gate cannot run when one is missing. Typing them again can only add mistakes.

Ratchet does not know about branches, so it cannot tell that a dependency is
finished in another workspace (Ratchet's ORD-9). The user who creates the
workspace may know, and this is the moment to say it.

A review of the plan does not carry over from the user's own checkout. Eyeball
ties a review to one git repository, and Boss's clone is another one. Tested
with a review approved in a checkout, `eyeball check` and `eyeball cat` in a
second clone both said that no review had been opened there. This matters when a
run has to confirm the plan's approval (`approval: eyeball`, Ratchet's EYE-4):
the plan then has to be reviewed from a workspace. All of Boss's workspaces
share one clone, so a review from one of them counts in the others.

**Acceptance.**
- A plan with `repos: [api, web]` gets a workspace with `api`, `web` and the
  plan repository.
- A plan that exists only in the user's own checkout is refused, and the error
  says to push it.
- A plan that names `apii` is refused before any worktree is added, and the
  error suggests `api`.

## Sharing plan changes

### HOME-4. In a plan repository, a plain pull and push go to the target

**Requirement.** In a plan repository, the worktree is on the workspace branch
like the others, and that branch tracks the repository's target: the default
branch, or the project branch when there is one (HOME-5). Boss sets two options
in the clone:

| Option | Value |
| --- | --- |
| `push.default` | `upstream` |
| `pull.rebase` | `true` |

An agent then shares its plan commits with `git pull` and `git push`, with no
arguments. The pull puts its commits after the ones already on the target, and
the push adds them to the target. Neither needs an approval. The workspace
branch itself is never published.

The agent's instructions ([agent-instructions.md](agent-instructions.md)) say to
pull and push after each plan commit. When Ratchet's `commits` setting is
`user`, the agent commits only once the user says so, at the end of the plan
(Ratchet's AGC-8), and nothing is shared before that. `boss workspace sync`
pulls the same way, and never pushes. Landing pushes whatever is left
([landing.md](landing.md)).

When a pull stops on a conflict, the agent resolves it, and Ratchet's manual
says how for a plan's record (Ratchet's CON-10). A sync aborts instead, and
names the files.

When a sync finds that the workspace branch tracks something else, it sets the
tracking back and says so.

**Reason.** A project can have two workspaces at once, such as one that writes
the next plan while another builds the current one. Git does not allow one
branch in two worktrees, so each has its own branch, and both push to the same
target.

Tested with git 2.56.1, with two worktrees set up this way:

- The first push from one worktree added its commit to `main`.
- A push from the other, which was then behind, was refused. After a pull it
  worked, and `main` had both commits in a line.
- This also held for a user whose global settings had `push.default=current` and
  `push.autoSetupRemote=true`, which would otherwise publish the workspace
  branch.

Git's refusal is what protects another agent's commits. An agent that forgets to
pull gets an error, and nothing is overwritten.

The setup has two gaps, seen in the same test. An agent that makes a branch of
its own and pushes it publishes that branch, when the user's
`push.autoSetupRemote` is on. An agent that runs `git push -u origin HEAD`
publishes the workspace branch, and later pulls no longer come from the target.
The instructions say to do neither, and the sync repairs the second.

**Acceptance.**
- Two workspaces of one project each commit to a different plan, pull and push.
  The target has both commits, and the remote has no workspace branch.
- A push from a workspace that is behind is refused, and the target is
  unchanged.
- After `git push -u origin HEAD` in the plan worktree, a sync makes the branch
  track the target again and says so.

**Rejected.**
- **The target itself checked out in the workspace.** Git would refuse a second
  workspace for that project.
- **A Boss command that commits, pulls and pushes.** Agents know the git
  commands, and a conflict would still have to be resolved with git.
- **A pull request for plan changes.** The overview gives the reason: an agent
  writes to a plan at every step.

### HOME-5. A project branch collects the work of several workspaces

**Requirement.** `boss project branch <repository>:<project> <branch>` sets a
project branch, and `--none` removes it. The setting is in `project_branches`
(HOME-1). A workspace created for that project afterwards has the project branch
as its target, in the plan repository and in every code repository. `boss
workspace create --target <branch>` chooses a target for one workspace.

A workspace keeps the target it was created with, in its record (WORK-2).

When the remote does not have the branch yet, the first push or landing creates
it. Until then, every rule that reads the target reads the default branch, such
as the commit a worktree starts from and the check for landed changes.

Boss does not land the project branch on the default branch. It is a branch on
the remote like any other, and the user opens one pull request for it, or merges
it, when the project is finished.

**Reason.** A team may want to review or release a project as one change, while
its parts are built one after another. Each workspace still lands its own
approved changes, on the project branch.

The branch has the same name in every repository, for the reason a workspace
branch has (WORK-1).

The target is kept in the record because changing it halfway would move work
that is already approved, and measured from the old target, to another place.

The cost is one more merge at the end, which can conflict with everything that
reached the default branch in the meantime. For that reason, a project has no
branch unless the user sets one.

Tested with git 2.56.1, in a plan repository whose project branch did not exist
yet, the first `git push` created it. A `git pull` before that failed, because
the ref did not exist. The agent's instructions say to expect this.

**Acceptance.**
- With the project branch `project/billing`, two workspaces of the project land
  on it, and the default branch is unchanged.
- Setting a project branch does not change the target of a workspace that exists
  already.
- The first workspace of a new project works when no repository has the branch
  yet.

**Rejected.** Naming the branch after the project's folder automatically. In a
repository of code, a branch with that name can already exist and have nothing
to do with the project.

## Finding work

### HOME-6. Boss lists the projects and plans that have been pushed

**Requirement.** `boss project list` prints each project in each repository that
holds plans, including one that has only a project branch so far, with the
branch set for it, if any, and the workspaces that use it. `boss project show
<repository>:<project>` prints the project's plans with the status Ratchet
computes for each. It marks a workspace of the project that has plan changes the
target does not have, committed or not.

Both read the target's latest fetched commit from the clone, and print when that
was. `--fetch` fetches first. They check out no files, and change nothing.

**Reason.** The user needs to see what there is to work on without a checkout of
the plan repository, and before a workspace exists.

The list shows what has been pushed, because several workspaces can hold
different copies of one plan, and combining them would need rules for which copy
wins. The mark tells the user that a newer copy exists, and in which workspace.

**Acceptance.**
- A plan pushed from another machine is listed after `--fetch`, with no
  workspace for it.
- A step closed in a workspace and not pushed is not in the project's status,
  and the workspace is marked.
- With the network down, both commands work without `--fetch`.
