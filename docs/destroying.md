# Removing a workspace

This document says what Boss checks before it removes a workspace, what it
keeps, and how a removal finishes. The same checks apply when one repository is
removed from a workspace (WORK-8).

## What stops a removal

### SAFE-1. Removal checks everything first, and stops when a file would be lost

**Requirement.** `boss workspace remove <name>` checks every worktree and the
workspace folder before it changes anything. It refuses when it finds any of
these, and lists all of them:

- a changed or untracked file in a worktree, or an unfinished merge, rebase or
  cherry-pick. This includes a changed file that git was told not to look at
  (`skip-worktree` or `assume-unchanged`)
- a file in the workspace folder, outside the worktrees, that Boss did not
  write, or text of the user's in `AGENTS.md`. Files in `.claude/` and
  `ratchet.json` do not stop the removal, and are copied as in SAFE-5
- another git repository inside a worktree, even in an ignored folder, that has
  a changed file, a stash, or a commit that is not on its remote
- the same in a submodule, except for a commit that the worktree's starting
  commit already uses
- a run that is working on a plan (Ratchet's CON-8), or a landing that has not
  finished (LAND-5)
- an agent of the runner that is working in the workspace (AGENT-3)
- a check that failed (P2).

The check runs in each worktree and in each submodule, with the git options that
list every untracked file and every submodule, so a setting cannot hide one. For
files in a worktree, the message says to commit them or to discard them
(SAFE-2). For files beside the worktrees, it says to move them or to discard
them.

Another worktree of the same clone inside this one, such as an agent's under
`.claude/worktrees/`, is checked and removed like the workspace's own.

**Reason.** These files and commits are in the workspace folder only, so
removing it would delete the last copy. A check that ran on one worktree after
another had been removed would find the problem too late.

An agent often writes notes beside the worktrees, where no `git status` shows
them. Claude Code writes its own settings to `.claude/` in the folder it starts
in, so refusing over that folder would stop most removals.

`git status` can also be silent inside a worktree. Tested with git 2.56.1, it
did not show a changed file marked `skip-worktree`, an untracked file when
`status.showUntrackedFiles` was `no`, or a changed submodule with `ignore =
all`. The options above showed the last two. They did not show an untracked file
inside a submodule while `status.showUntrackedFiles` was `no`, and the same
check run in the submodule did. `git ls-files -v` finds the marked files.

A submodule has its own repository, and git deletes it with the worktree. Tested
with git 2.56.1, `git worktree remove` refused every worktree that had a
submodule, and `--force` deleted a submodule's commit that had not been pushed.
After `git submodule update`, `git status` showed nothing about that commit. So
Boss looks in the submodule's own branches and reflog. A commit that was amended
there also stops the removal, because it looks the same.

**Acceptance.**
- With an untracked file in the second of three repositories, nothing is
  removed, and the message names the file.
- `notes.md` beside the worktrees stops the removal.
- A commit made in a submodule and then left by `git submodule update` stops it.
- A worktree with clean submodules is removed without a flag.
- When git cannot read one worktree, the removal is refused, names it, and gives
  git's error.
- A dependency that a build tool cloned into an ignored folder, with nothing
  changed in it, does not stop the removal.
- A changed file in a worktree under `.claude/worktrees/` stops it.

### SAFE-2. Files are discarded only by naming exactly what is lost

**Requirement.** A refusal over files, a submodule or another repository prints
an ID that stands for everything it listed, with the files' content. `boss
workspace remove <name> --discard <ID>` removes the workspace and those files.
When anything has changed since, it refuses and prints the new list. It does not
skip the other checks.

`boss install` makes Claude Code ask the user before a command with `--discard`
runs, as it does for an approval (INST-5). The agent's instructions say to use
it only when the user has said to discard the files.

**Reason.** A plain `--force` accepts whatever is there when it runs, including
a file saved after the user looked at the list.

**Acceptance.**
- `--discard` with the printed ID removes the workspace.
- After one more file is changed, the same command is refused, and the output
  lists that file too.
- `--discard` does not remove a workspace while a run is working in it.

**Rejected.** Saving discarded files in a commit first. The user has just said
that they are not wanted, and Boss would have to say where they are and when
they are deleted.

## What a removal keeps

### SAFE-3. A branch is deleted only when its work is somewhere else

**Requirement.** Boss looks at every branch that the workspace used: the
workspace branch, the branch each worktree is on, and each branch that the
worktree's reflog says it was on. It reads them before it removes the worktree,
because git deletes that reflog with it. When there is no reflog, the output
says that other branches may exist.

A branch's work is **safe** when every commit on it is on a branch of the
remote, or its changes have landed (LAND-8). A recorded landing covers the
branch only up to the commit in the record. In a plan repository, the changes
have to be on the target. Boss fetches first, as REPO-9 describes.

Boss deletes a branch that is safe, unless another workspace or worktree uses
it. It keeps every other branch in the clone and does not refuse. The output
names each branch it kept, with the number of commits that are nowhere else, the
clone's path, and the reason. When the workspace branch is one of them, it says
that creating the workspace again continues it (WORK-5).

The engine also lets its caller delete that work, and the runner's page uses
this when the user chooses it. The check before the removal returns the branches
that would be kept, the commits that would get a ref (SAFE-4), and one ID for
all of them. When the caller gives the ID back, the engine checks again. If
anything differs, it refuses with the new list and removes nothing. Otherwise it
removes the workspace and deletes what the ID stands for. A branch that another
workspace uses or is based on is not in the list and is kept, and so is every
stash. When a check cannot be made, there is no ID. `boss workspace remove` has
no flag for this.

When the fetch fails or a check cannot be made, the removal goes on, and Boss
keeps the branches it is not sure about.

**Reason.** Commits are in the clone, not in the workspace folder, so removing
the folder does not lose them. Refusing would stop a cleanup that loses nothing,
and users would learn to go around the check. Saying nothing would leave work
that nobody remembers.

Agents create branches of their own. In one measured case, an agent committed on
the workspace branch and moved to a new one. The removal looked only at the new
branch, deleted the first, and its commit was lost.

Being behind or ahead of the branch it tracks says nothing here. A workspace
branch can be on the remote under its own name and still be ahead of the target.

The fetch matters because a colleague may have deleted the remote's branch. The
clone would still show it, and the last copy would be deleted.

**Acceptance.**
- With two unpushed commits, the workspace is removed, and the output names the
  branch, the two commits and the clone.
- A commit on a branch that the agent made and then left is kept, and its branch
  is named.
- After a squash merge, the branch is deleted.
- With the remote unreachable, the workspace is removed and its branches stay.
- An ID for two unpushed branches is refused after one more commit on either,
  and the workspace is still there.
- An ID never deletes a branch that another workspace is based on.
- A branch that another workspace is based on is kept while that workspace has
  it as its base.

**Rejected.**
- **A flag of `boss workspace remove` that deletes branches with unpushed
  work.** The removal works without it, so a flag would only give an agent a way
  to lose commits. `git branch -D` deletes one branch by name.
- **`git branch -d` as the check.** It compares with the branch that this one
  tracks, so it refuses branches that are safely on the remote.

### SAFE-4. Commits on no branch and stashes are kept

**Requirement.** When a worktree's latest commit is on no branch and not on the
remote, Boss creates the ref `refs/boss/kept/<workspace>/<number>` for it. It
does the same for each commit that the worktree's reflog shows was left that way
by a checkout. The number is the next free one, and a commit that already has
such a ref gets no second one. The output prints each ref and its commit's
subject.

Stashes stay in the clone. All its worktrees share one list, and git records
only the name of the branch a stash was made on. The output names the stashes
made on this workspace's branches, and separately those it cannot match to a
workspace.

`boss repo remove` treats a kept ref or a stash like a branch with work
(REPO-3).

A commit that an amend or a rebase replaced, that `git reset` left out, or whose
branch was deleted, gets no ref.

**Reason.** Git deletes commits that no ref points to, after two weeks by
default. Tested with git 2.56.1, a commit with a ref outside `refs/heads` was
still there after a fetch with `--prune` and a full `git gc`, and it was gone
after the ref was deleted.

The other commits were replaced or dropped by a command given for that purpose.
Every rebase makes some, so keeping them would hide the ones that matter.

**Acceptance.**
- A commit made on a detached HEAD, and then left for a branch, has a ref after
  the removal.
- After an amend and a rebase with no other work, no ref is created.
- A clone with a kept ref is not deleted by `boss repo remove` without the ID of
  REPO-3.

### SAFE-5. Single ignored files are kept for at least 30 days

**Requirement.** Before it removes a worktree, Boss lists its ignored files, and
those of its submodules, with `git status --ignored=matching
--untracked-files=all`. An ignored file of up to 1 MB is copied to Boss's state
folder, readable by the user only. A larger file, and a folder that is ignored
as a whole, such as `node_modules/`, is deleted. So is the rest once the copies
of one removal reach 20 MB, taking the smallest files first. The output says
where the copies are, and names what was deleted and not copied, with one line
for each folder.

The first Boss command that changes something after 30 days deletes the copies,
and the workspace's logs, which the removal put beside them. `--no-copies` makes
none.

**Reason.** An ignored file can be the only copy of something typed by hand,
such as local settings and passwords. Tested with git 2.56.1, `git worktree
remove` deleted an ignored file with no message.

Refusing over them would stop nearly every removal, because installed packages
and build output are ignored too. In `matching` mode, git lists a file
separately when a pattern matches the file itself, and lists a folder when a
pattern matches the folder. Settings are usually the first kind, and packages
the second. A settings file inside an ignored folder is not copied, and the
output names the folder. The sizes and the number of days are judgments.

**Acceptance.**
- An ignored `local.conf` is in the state folder after the removal, and
  `node_modules/` is not.
- The copies' folder can be read by no other user.
- The output names every ignored folder that was deleted.

**Rejected.** Moving the whole workspace to a trash folder. It would keep
everything, and use the space of every installed package until it was emptied.

## Finishing

### SAFE-6. A removal that stops halfway can be run again

**Requirement.** After the checks, Boss:

1. marks the workspace's record as being removed, with every branch it found and
   its latest commit
2. makes the refs and copies of SAFE-4 and SAFE-5
3. checks every worktree and the workspace folder again, for changed files, new
   commits and a run that has started, and stops when it finds any. When the
   check passes, it writes that to the record
4. deletes each worktree's folder, and then clears git's registration
5. deletes the branches that are safe, each only if it is still at the recorded
   commit (`git update-ref -d`)
6. deletes the workspace folder, without following links
7. writes for each workspace based on this one whether its work had landed
   (LAND-9)
8. moves the record to the list of removed workspaces.

When step 1, 2 or 3 stops, Boss clears the mark, and the workspace can be used
as before. After a kill in one of those steps, the next command clears it. From
step 4 on, a workspace whose removal stopped is listed as partly removed, and
the other commands that change it are refused. Running the command again
continues, and does not check the worktrees again.

`boss workspace repo remove` does steps 1 to 5 for its repositories, and takes
the same options.

`boss workspace list --removed` prints the removed workspaces, with each branch,
its latest commit, whether it was kept, and the git command that creates it
again. Boss never deletes this list.

**Reason.** The record is the last thing to go, because it is what makes the
workspace visible. If it went first, a failure would leave a folder and branches
that no command knows about.

A second check of a half-deleted worktree would always fail, because its missing
files look like changes. Tested with git 2.56.1, once the worktree's `.git` file
was gone, `git worktree remove --force` failed too. After the rest of the folder
was deleted, the same command cleared the registration.

Deleting a branch also deletes its reflog, so the list is the only place that
still has the commit's ID. Git keeps the commit itself for about two weeks when
nothing else points to it.

**Acceptance.**
- After `kill -9` at any step, the same command finishes the removal.
- A file saved or a commit made between the first check and step 3 stops the
  removal. The file or commit is still there, and `boss workspace sync` works.
- A commit that another process adds to a branch after step 3 is kept.
- A link in the workspace folder that points to a checkout is deleted, and the
  checkout is untouched.
- The printed git command brings back a branch that was just deleted.

### SAFE-7. A workspace whose folder is missing is removed only on request

**Requirement.** When the workspace's folder is missing (WORK-2), `boss
workspace remove` refuses, and prints where the folder was. With `--missing`, it
removes the record and git's registrations, and treats branches and commits as
SAFE-3 and SAFE-4 say. The output says that files could not be checked. It
applies to one missing worktree in the same way, and the others are checked as
usual. When no folder is missing, `--missing` is refused.

When a worktree is there and git cannot read it, the user repairs it, or moves
the folder away and uses `--missing`.

**Reason.** The folder may have been moved, or be on a disk that is not mounted.
After the registrations are cleared, moving it back no longer repairs it.

The branches can still be found. Tested with git 2.56.1, the reflog of a
worktree was still in the clone after its folder was deleted, and it named the
branch that had been left.

**Acceptance.**
- After `rm -rf` of the folder, `boss workspace remove export` is refused, and
  with `--missing` it succeeds.
- An unpushed branch of the missing workspace is kept and named.
- With one of two worktrees deleted by hand and a changed file in the other,
  `--missing` is still refused, and names the file.
