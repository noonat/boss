# Engineering

This document says how Boss is built and tested. Boss follows Ratchet's
engineering requirements where they fit, and this document gives the differences
and what Boss adds.

## The build

### BLD-1. Boss is one Go module that builds one binary

**Requirement.** Boss is written in Go, as the module `github.com/noonat/boss`.
`go install` builds the `boss` binary with no other tool. Released binaries are
for Linux and macOS, on amd64 and arm64, built as Ratchet's are (Ratchet's
ENG-1).

`go.mod` requires one released version of Ratchet, and `boss version` prints it.
While both are developed together, a `go.work` file that lists both folders
makes Go use the local Ratchet. Git ignores that file and `go.work.sum`. Until
Ratchet is published, GitHub Actions checks out both repositories and writes a
`go.work` file too.

The program builds the runner's page itself (SERV-8), so only work on the page
needs Node.

**Reason.** One binary with no other parts is what an agent's machine needs, and
the user installs both tools the same way.

A `replace` line in `go.mod` would do the same as `go.work`, and it would be
committed with a path that exists on one machine only. Tested with Go 1.26.8, a
module that imports an unpublished one did not build by itself, and built and
passed `go vet` with a `go.work` file.

Boss cannot be installed with `go install` from its published path until Ratchet
has a published version.

**Acceptance.**
- With `GOWORK=off`, a clean checkout of a release builds.
- The test suite fails when `go.mod` has a `replace` line.

### BLD-2. The engine does the work, and the command line is one caller of it

**Requirement.** Boss is split as Ratchet is (Ratchet's ENG-2). The engine has
the rules for repositories, workspaces, plans, landing and removal, and the
types of the JSON output. The command line has flags, text and exit codes. The
engine prints nothing, does not exit, and does not read the working directory,
the environment or the settings folders by itself. Its caller passes them in. A
caller can also pass a function that gets the progress of a creation: for each
repository, when its fetch, its worktree and its setup start and end.

The engine takes its other programs as interfaces: git (BLD-4), GitHub, Eyeball,
and the clock.

Boss uses these parts of Ratchet's library (Ratchet's ENG-2):

- the status of plans whose content the caller passes in, so that Boss can read
  them from a commit (HOME-3, HOME-6)
- the locked write of a file, also for a file that does not exist yet (LOCK-2)
- the check for a run that is working on a plan (LAND-4, SAFE-1)
- `ratchet plan verify`, with the gates' output as it arrives (LAND-5)
- the types of the error object and of a plan in JSON (CMD-5).

**Reason.** The runner is a second caller. In one tool, a server and a
command line each had a rule of their own for the same question, and gave
different answers.

**Acceptance.**
- A test fails when an engine package writes to the terminal, exits, or reads
  the environment or the working directory.
- For every refusal code (CMD-4), a test gets the same code from the engine and
  from the command line.

### BLD-3. The standard library comes first, and each other module has a reason

**Requirement.** Boss uses the standard library, Ratchet, and these modules,
each for what Ratchet uses it for (Ratchet's ENG-4):
`github.com/cockroachdb/errors`, `golang.org/x/term` and
`github.com/urfave/cli/v3`. The runner's server also uses
`github.com/evanw/esbuild` to build the page (SERV-8), and
`github.com/SherClockHolmes/webpush-go` to encrypt notifications (SET-6). That
one needs `github.com/golang-jwt/jwt/v5` and `golang.org/x/crypto`.
`github.com/onsi/gomega` is for tests only. A test walks the imports of Boss's
own packages and fails on any other module. A module is added to this list in
the change that first uses it.

The page's packages are those that `web/package.json` lists. `playwright` and
`axe-core` are for tests only (SCR-8), and follow SERV-8's rule for tests that
need Node.

Boss parses no plan and writes to none. It calls Ratchet's library for both. It
uses Eyeball, git, `gh` and `claude` by their commands.

**Reason.** Each module is code that has to be trusted with the user's
repositories and kept up to date.

The flag module accepts more than CMD-2 allows. Tested with version 3.16.3, it
read `-discard X` as `--discard X`, took a flag between two command words, and
used the last value of a flag that was given twice. An `ask` rule does not match
the first two forms (INST-5). So Boss checks the arguments itself before the
module parses them.

Calling Ratchet's library gives one set of rules for plans. Eyeball has no
library, and git's own command is the only program that follows the user's git
configuration completely.

**Acceptance.** Importing a module that is not listed fails the test, which
names the module and the package.

## Talking to other programs

### BLD-4. One package runs git, and its answers include "unknown"

**Requirement.** One package runs git, behind an interface with a method for
each thing Boss asks or does. Methods that make a change listed in REPO-7 take a
value that stands for the repository's lock (LOCK-4), and are refused when it is
empty, released or for another repository. A rebase or a reset in a worktree
takes the value of the workspace's lock instead, because its branch is checked
out in that worktree only.

A method that answers a question about work, such as how many commits no remote
has, returns the answer and whether it is known. A test fails when code ignores
the second value.

When a command asks several questions about one repository, the package answers
them from as few git processes as it can, such as one `git for-each-ref` for all
branches. It forgets those answers after any change that Boss makes, after
waiting for a lock, and after a gate or a setup command. The checks that these
documents ask for a second time (LAND-5 step 5, SAFE-6 step 3 and LOCK-4) always
ask git again.

**Reason.** Some of the ways to lose work in these documents are a wrong
question to git or a wrong reading of its answer. With one package, each
question is written and tested once.

An error that is turned into 0 says that nothing would be lost (P2). Go lets a
caller ignore a second value, so a test looks for that.

A method that asks for the lock's value makes a missing lock visible where the
method is called. Go would still accept an empty value, so the method checks it.

An agent can commit while a gate runs, and an answer from before the gate would
hide that commit.

Processes are counted because they add up. In one tool, answering branch
questions from one listing lowered the git processes of its test suite from
43,469 to 31,175.

**Acceptance.**
- A test fails when any other package starts git.
- Calling a method with a released lock, or with another repository's, is
  refused and changes nothing.
- A commit made while a gate runs is found by step 5 of a landing.
- With a clone that git cannot read, each question returns unknown, and `boss
  workspace remove` is refused.
- `boss workspace show` for a workspace with five repositories starts no more
  git processes than a number that the test sets.

### BLD-5. One package starts every other program

**Requirement.** One package starts git, `gh`, `eyeball`, `claude`, `tailscale`,
the system's service command and setup commands. It gives each its own session,
no standard input, the time limits and signals of REPO-10, and an environment
without the variables that make git use another repository (`git rev-parse
--local-env-vars`). It returns the process group for the record, and adds the
operation's ID to the environment (LOCK-7). Ratchet's library starts the gates,
with the environment that Boss passes in, which has the ID too. An agent of the
runner gets an input, which its keeper writes to, and has no time limit
(AGENT-2).

`gh`, `eyeball`, `tailscale` and the service command have a time limit of 60
seconds, and setup commands have 30 minutes. These are judgments.

**Reason.** Boss is often run by an agent, from inside a git hook or from a
gate. A `GIT_DIR` that is left in the environment would send Boss's commands to
the wrong repository.

This repeats a part of Ratchet's own package (Ratchet's ENG-17). Boss needs a
new session for each program, so that ssh cannot ask on the terminal, and a
record of its process group. Ratchet needs neither. Ratchet also stops
everything that a setup command left running, and Boss does not, because a setup
command may start a service that the workspace needs.

**Acceptance.**
- A test fails when any other package starts a process.
- With `GIT_DIR` set to another repository, every command works on the right
  one.

### BLD-6. Assumptions about other programs are tested against the real ones

**Requirement.** These documents say how git, Claude Code, Eyeball and `gh`
behave, with the version where it was tested. The file `assumptions.md` beside
the tests lists each statement that Boss relies on, with its requirement and the
name of its test:

- for git, in the normal suite, against the installed git, and in GitHub Actions
  also against 2.48, the oldest version Boss accepts (REPO-8)
- for Eyeball, `gh` and Claude Code, in a separate suite that `make live` runs.
  It uses the real programs, a scratch repository on GitHub, a scratch Claude
  Code folder with an API key from the environment, and an Eyeball data folder
  of its own, so the user gets no notification. It prints the version of each
  program.

The live suite runs only on the user's machine, when the user or an agent that
the user asked starts it. GitHub Actions never runs it, and `make check` and a
release do not need it.

In the normal suite, `gh`, `eyeball` and `claude` are replaced by fakes. The
live suite gives each case to the fake and to the real program, and fails when
they differ. `tailscale` has a fake with recorded answers and is not in the live
suite, because a test would change what the user's machine serves.

**Reason.** Boss's safety rests on details, such as which command forms an `ask`
rule stops (INST-5). A new version of Claude Code could change that without an
error anywhere.

The live suite needs a network, two accounts and some model use, which is too
much for every change, and the accounts' secrets stay out of GitHub. The cost is
that a change in another program is found only when the suite is run.

**Acceptance.**
- A test reads the list, and fails when a test it names does not exist or a
  requirement it names is not in these documents.
- When the rule for `boss ws approve` is taken out, the live suite fails.

## Tests

### BLD-7. A test touches nothing outside its own folders

**Requirement.** Every test package uses the isolation of Ratchet's ENG-8, with
Boss's variables added: temporary folders for `HOME` and the XDG and Claude Code
folders, a git configuration of its own, and stubs for the programs of BLD-6
that fail when a test runs them without meaning to. Remotes are bare
repositories in the test's folder. Its git configuration allows submodules from
a local path.

The tests that use real git also run with a hostile git configuration:
`push.autoSetupRemote`, `push.default=current`, `push.followTags`,
`pull.rebase=false`, `rebase.updateRefs`, `rebase.autoStash`,
`status.showUntrackedFiles=no`, commit signing with a key made for the test, and
another name for the default branch. `make check` runs them with all of these at
once, and GitHub Actions also with each one alone.

Hooks that fail have tests of their own. A `pre-rebase` or `pre-push` hook that
fails stops a landing, and every branch that was not published is put back.

**Reason.** A test that used the user's settings folder could remove their
workspaces.

Users have settings that Boss's authors do not. Several of the rules in these
documents exist because a setting changed what git did.

**Acceptance.**
- The suite passes when the real settings folder cannot be read.
- With `rebase.updateRefs` set, a landing leaves a second branch that an agent
  made in the worktree where it was.

### BLD-8. Each command that changes something is killed at every step

**Requirement.** One function in the engine runs the steps of a create, sync,
landing, base change and removal, from a list in which each step has a name. A
test starts Boss as a separate process, kills it with SIGKILL after one of the
steps, makes a new commit and a new file in the worktree as an agent would, and
runs the next command. It does this after every step in the list. It also does
it in the middle of two of them: while git is rebasing, and when half of a
folder has been deleted. After each run, it checks that:

- every commit that existed before or was made since can be reached from a
  branch or a kept ref, or is named in the output or in the list of removed
  workspaces. A commit that a finished rebase replaced is not counted, when its
  replacement is there.
- every file that was not committed is still there, unless its removal was asked
  for
- the workspace can be used, or the output gives a command that works.

A second set of tests starts two commands at once, for each pair that can meet,
and checks the same things. A test of a lock or of a shared file uses separate
processes (Ratchet's ENG-9). All of these are part of `make check`, and are
marked as slow (Ratchet's ENG-14).

**Reason.** A rule can look right when it is read and still lose work. Tested
with git 2.56.1, `git reset --keep` to the commit from before a crash removed a
commit that was made after it, with no message (LOCK-7). A list of cases written
by hand can leave such a case out, and going through every step does not.

The number of tests grows with the number of steps, so they take the largest
part of the suite's time. That is assumed, not measured.

**Acceptance.**
- A step that is added to the list is tested with no change to the test.
- A test fails when one of these commands changes something outside the list.
- With the check of LOCK-7 taken out, so that a branch is always put back, the
  suite fails.

### BLD-9. The rest is as in Ratchet

**Requirement.** These requirements of Ratchet's apply to Boss, with Boss's
names in place of Ratchet's: ENG-6 (errors), ENG-7 (one function for a derived
value), ENG-10 (lists read from the source), ENG-11 (flaky tests), ENG-12
(platforms), ENG-13 (a fake of git with contract tests), ENG-14 (`make check`),
ENG-15 (GitHub Actions) and ENG-16 (conventions as tests). The variable that
shows stacks is `BOSS_DEBUG`.

`make check` also checks the page: its types, its tests, and that the package
files and the generated types are current (SERV-8). The tests in browsers
(SCR-8) run with Chromium there, and with all three browsers in GitHub Actions.

**Reason.** An agent that works on both learns one set of rules. A second set
for the same questions would have to be compared with the first at every change.

**Acceptance.** Each of these has the acceptance that Ratchet's document gives
it.
