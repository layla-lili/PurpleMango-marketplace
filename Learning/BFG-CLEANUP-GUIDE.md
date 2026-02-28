# BFG Repo-Cleaner: Complete Guide

## Overview

**BFG (Big File Cleaner)** is a powerful tool for removing sensitive data, large files, or entire folders from Git history. It's simpler and faster than `git filter-branch`.

### When to Use BFG
- Accidentally committed large files (videos, databases, node_modules)
- Committed sensitive data (API keys, passwords)
- Need to remove folders from entire git history
- Want cleaner git history without sensitive files

---

## Installation

### macOS (Homebrew)
```bash
brew install bfg
```

### Other Systems
```bash
# Download from official repo
wget https://repo1.maven.org/maven2/com/madgag/bfg/1.15.0/bfg-1.15.0.jar
```

### Verify Installation
```bash
bfg --version
# Output: bfg 1.15.0
```

---

## Core Concepts

| Tool | Best For | Speed | Complexity |
|------|----------|-------|-----------|
| **BFG** | Removing folders/files | ⚡ Fast | 🟢 Simple |
| **git filter-branch** | Complex filtering | 🐢 Slow | 🔴 Complex |
| **git gc** | Garbage collection | ⚡ Very Fast | 🟢 Simple |

---

## Complete BFG Workflow

### Step 1: Create a Bare Clone (IMPORTANT!)

Always work on a **bare clone** (copy with no working directory) to safely rewrite history:

```bash
cd /tmp
git clone --mirror /path/to/repo repo-name.git
cd repo-name.git
```

**Why?** 
- Original repo stays untouched
- If something goes wrong, you can retry
- BFG can safely rewrite all history

### Step 2: Run BFG with Appropriate Options

#### Remove a Folder
```bash
bfg --delete-folders test-ledger
```

#### Remove a File Type
```bash
# Remove all .log files
bfg --delete-files '*.log'
```

#### Remove Files by Pattern
```bash
# Remove all node_modules folders
bfg --delete-folders node_modules
```

#### Strip Blobs Bigger Than X
```bash
# Remove files larger than 100MB
bfg --strip-blobs-bigger-than 100M
```

#### Remove Sensitive Data
```bash
# Replace passwords in files (create replacements.txt first)
bfg --replace-text replacements.txt
```

### Important Flags

| Flag | Purpose |
|------|---------|
| `--no-blob-protection` | Allow modifying even current HEAD commit |
| `--private` | Omit old commit IDs from messages (privacy) |
| `--massive-non-file-objects-sized-up-to 10M` | Handle large commits |

### Step 3: Clean Up References

```bash
cd /tmp/repo-name.git
git reflog expire --expire=now --all
git gc --prune=now --aggressive
```

**What this does:**
- `git reflog expire` → Deletes recovery references
- `git gc --prune=now` → Removes orphaned objects
- `--aggressive` → More thorough compression

### Step 4: Update Your Working Repository

```bash
cd /path/to/repo
git fetch /tmp/repo-name.git main
git reset --hard FETCH_HEAD
```

Alternatively:
```bash
git pull /tmp/repo-name.git main:main --force
```

### Step 5: Verify Cleanup

Check that unwanted files are gone:

```bash
# Search for folder in history
git log --all --full-history -- backend/test-ledger

# Check for large files
git rev-list --all --objects | git cat-file -p --batch-all | sort -k 3 -n -r | head
```

If nothing is returned, cleanup was successful! ✅

### Step 6: Force Push to Remote (If Desired)

⚠️ **WARNING:** This rewrites remote history!

```bash
# Only if you own the repo and no one else is working on it
git push origin main --force
```

---

## Real-World Example: Removing test-ledger

This is exactly what we did in the NFT Marketplace project:

```bash
# 1. Create bare clone
cd /tmp
rm -rf nft-marketplace.git
git clone --mirror /Users/laylaabdulla/nft-marketplace nft-marketplace.git

# 2. Remove test-ledger from ALL commits
cd nft-marketplace.git
bfg --delete-folders test-ledger --no-blob-protection

# 3. Clean references
git reflog expire --expire=now --all
git gc --prune=now --aggressive

# 4. Update original repo
cd /Users/laylaabdulla/nft-marketplace
git fetch /tmp/nft-marketplace.git main
git reset --hard FETCH_HEAD

# 5. Verify it's gone
git log --all --full-history -- backend/test-ledger
# (No output = success!)

# 6. Force push to origin
git push origin main --force
```

**Results:**
- Before: Commit `78af0255` (contained test-ledger)
- After: Commit `f68770d8` (test-ledger completely removed)
- Git history rewritten across all 3 commits

---

## Best Practices

### ✅ DO
- Always use `git clone --mirror` first
- Keep the bare clone until you verify everything works
- Add files to `.gitignore` BEFORE running BFG
- Test in a safe environment first
- Communicate with team before force-pushing

### ❌ DON'T
- Run BFG directly on your working repo (can corrupt it)
- Force-push without warning your team
- Use BFG for minor cleanups (just add to `.gitignore`)
- Delete the bare clone immediately (keep for reference)

---

## Troubleshooting

### Problem: "No refs to update - no dirty commits found"
**Cause:** BFG protecting HEAD commit (current version has the files)

**Solution:** Add `--no-blob-protection` flag
```bash
bfg --delete-folders test-ledger --no-blob-protection
```

### Problem: "Unknown option --force"
**Cause:** You're using an old BFG version or wrong syntax

**Solution:** Check your BFG version and use correct flags
```bash
bfg --version
# Use supported flags: --no-blob-protection, --private, etc.
```

### Problem: Git push fails with "non-fast-forward"
**Cause:** Local history diverged from remote

**Solution:** Use `--force` flag
```bash
git push origin main --force
```

### Problem: Files still appear in working directory
**Cause:** They're not tracked by git (just on disk)

**Solution:** Delete manually (if gitignored) or add to `.gitignore`
```bash
rm -rf backend/test-ledger/
```

---

## Comparison: BFG vs git filter-branch

### BFG
```bash
bfg --delete-folders test-ledger
```
✅ Simple syntax
✅ 10-100x faster
✅ Built for this exact use case
❌ Less flexibility for complex filters

### git filter-branch
```bash
git filter-branch --tree-filter 'rm -rf test-ledger' HEAD
```
❌ Complex syntax
❌ Very slow on large repos
❌ Easy to make mistakes
✅ More powerful for edge cases

---

## Additional Resources

- **Official BFG Website:** https://rtyley.github.io/bfg-repo-cleaner/
- **Git Documentation:** https://git-scm.com/book/en/v2
- **Removing Sensitive Data:** https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository

---

## Quick Reference

```bash
# Install
brew install bfg

# Create safe copy
git clone --mirror /path/to/repo repo.git
cd repo.git

# Remove folder
bfg --delete-folders test-ledger --no-blob-protection

# Clean up
git reflog expire --expire=now --all
git gc --prune=now --aggressive

# Update original
cd /path/to/repo
git fetch /tmp/repo.git main && git reset --hard FETCH_HEAD

# Verify
git log --all --full-history -- test-ledger

# Push (careful!)
git push origin main --force
```

---

**Last Updated:** February 27, 2026
**Use Case:** Removed `backend/test-ledger/` from NFT Marketplace git history
