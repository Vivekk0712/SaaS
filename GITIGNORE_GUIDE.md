# .gitignore Guide

## Overview

This project uses a comprehensive global `.gitignore` file at the root level that protects all subdirectories and plugins.

## What's Protected

### 🔒 Secrets & Environment Files
- All `.env` files and variants
- API keys, tokens, credentials
- Private keys and certificates
- Service account files

### 📦 Dependencies
- `node_modules/` directories
- Package manager lock files (optional)
- Build outputs and caches

### 📝 Logs & Temporary Files
- All log files (`*.log`)
- Temporary files and backups
- Cache directories

### 💻 IDE & Editor Files
- VSCode settings (except shared ones)
- IntelliJ IDEA files
- Vim/Emacs temporary files

### 🖥️ Operating System Files
- macOS `.DS_Store`
- Windows `Thumbs.db`
- Linux `.directory`

## File Structure

```
ERP_System/
├── .gitignore                    # Global ignore rules (applies to all)
├── SECURITY.md                   # Security guidelines
├── GITIGNORE_GUIDE.md           # This file
│
├── whatsapp_plugin/
│   ├── .env                      # ✗ Ignored (secrets)
│   ├── .env.example              # ✓ Committed (safe template)
│   ├── node_modules/             # ✗ Ignored (dependencies)
│   └── dist/                     # ✗ Ignored (build output)
│
└── gmail_ses_plugin/
    ├── .env                      # ✗ Ignored (secrets)
    ├── .env.example              # ✓ Committed (safe template)
    ├── node_modules/             # ✗ Ignored (dependencies)
    └── dist/                     # ✗ Ignored (build output)
```

## Quick Commands

### Check if a file is ignored
```bash
git check-ignore -v filename
git check-ignore -v .env
git check-ignore -v whatsapp_plugin/.env
```

### See what will be committed
```bash
git status
git diff --cached
```

### List all ignored files
```bash
git status --ignored
```

### Force add an ignored file (use carefully!)
```bash
git add -f filename
```

## Common Scenarios

### Adding a New Plugin

When creating a new plugin:

1. **Create `.env.example`** with placeholder values:
```bash
# new_plugin/.env.example
API_KEY=your_api_key_here
DATABASE_URL=your_database_url_here
```

2. **Copy to `.env`** and add real values:
```bash
cp .env.example .env
# Edit .env with actual credentials
```

3. **Verify `.env` is ignored**:
```bash
git check-ignore -v new_plugin/.env
# Should output: .gitignore:8:.env    new_plugin/.env
```

4. **Commit only `.env.example`**:
```bash
git add new_plugin/.env.example
git commit -m "Add new plugin environment template"
```

### Updating .gitignore

If you need to add new ignore patterns:

1. **Edit `.gitignore`** at the root
2. **Add your pattern** in the appropriate section
3. **Test it**:
```bash
git check-ignore -v your_file
```
4. **Commit the change**:
```bash
git add .gitignore
git commit -m "Update gitignore for new pattern"
```

### Removing Accidentally Committed Files

If you committed a file that should be ignored:

1. **Add to `.gitignore`** if not already there
2. **Remove from git** (keeps local file):
```bash
git rm --cached filename
```
3. **Commit the removal**:
```bash
git commit -m "Remove accidentally committed file"
```

## Environment File Patterns

The `.gitignore` protects these patterns:

```gitignore
# Exact matches
.env

# All variants
.env.*
*.env

# Specific variants
.env.local
.env.development
.env.production
.env.test

# Backups
.env.backup
.env.bak
```

## What Gets Committed

### ✓ Safe to Commit
- `.env.example` files (no real secrets)
- Source code
- Documentation
- Configuration templates
- Package.json files
- README files

### ✗ Never Commit
- `.env` files (contain secrets)
- `node_modules/` (dependencies)
- Build outputs (`dist/`, `build/`)
- Log files
- Database files
- Private keys

## Plugin-Specific Ignores

The global `.gitignore` includes specific rules for each plugin:

```gitignore
# Gmail/SES Plugin
gmail_ses_plugin/.env
gmail_ses_plugin/node_modules/
gmail_ses_plugin/dist/
gmail_ses_plugin/logs/
gmail_ses_plugin/*.log

# WhatsApp Plugin
whatsapp_plugin/.env
whatsapp_plugin/node_modules/
whatsapp_plugin/dist/
whatsapp_plugin/logs/
whatsapp_plugin/*.log
```

## Troubleshooting

### File still being tracked after adding to .gitignore

Git tracks files that were committed before being ignored. To fix:

```bash
# Remove from git but keep locally
git rm --cached filename

# Commit the removal
git commit -m "Stop tracking filename"
```

### .gitignore not working

1. **Check if file was previously committed**:
```bash
git ls-files | grep filename
```

2. **Clear git cache**:
```bash
git rm -r --cached .
git add .
git commit -m "Fix gitignore"
```

3. **Verify pattern syntax**:
```bash
git check-ignore -v filename
```

### Want to ignore everything except specific files

Use negation patterns:

```gitignore
# Ignore everything in directory
secrets/*

# But not the README
!secrets/README.md
```

## Best Practices

### 1. Review Before Committing
```bash
git status
git diff --cached
```

### 2. Use .env.example
Always provide a template without real values.

### 3. Document Required Variables
Add comments in `.env.example` explaining each variable.

### 4. Test Ignore Rules
Use `git check-ignore -v` to verify patterns work.

### 5. Keep .gitignore Updated
Add new patterns as the project grows.

### 6. Use Global Gitignore
For personal preferences (IDE files), use global gitignore:
```bash
git config --global core.excludesfile ~/.gitignore_global
```

## IDE Integration

### VSCode

Add to `.vscode/settings.json`:
```json
{
  "files.exclude": {
    "**/.env": true,
    "**/node_modules": true,
    "**/dist": true
  },
  "search.exclude": {
    "**/.env": true,
    "**/node_modules": true,
    "**/dist": true
  }
}
```

### IntelliJ IDEA

Settings → Editor → File Types → Ignore files and folders:
```
.env;*.env;node_modules;dist;
```

## Verification Checklist

Before pushing code:

- [ ] Run `git status` to see what will be committed
- [ ] Verify no `.env` files in the list
- [ ] Check no `node_modules/` directories
- [ ] Confirm no log files or build outputs
- [ ] Review `git diff --cached` for secrets
- [ ] Test with `git check-ignore -v .env`

## Resources

- [Git Documentation - gitignore](https://git-scm.com/docs/gitignore)
- [GitHub gitignore templates](https://github.com/github/gitignore)
- [gitignore.io](https://www.toptal.com/developers/gitignore)

## Questions?

If you're unsure whether a file should be committed, ask yourself:

1. Does it contain secrets or credentials? → **Don't commit**
2. Can it be regenerated (build output, dependencies)? → **Don't commit**
3. Is it specific to my machine (IDE settings)? → **Don't commit**
4. Is it needed by other developers? → **Commit**

When in doubt, check with the team or refer to `SECURITY.md`.
