# Security Guidelines

## Environment Variables & Secrets

### ⚠️ CRITICAL: Never Commit Secrets

This project uses a comprehensive `.gitignore` to protect sensitive information. **Never commit:**

- `.env` files
- API keys and tokens
- Database credentials
- AWS access keys
- Private keys (`.pem`, `.key`, `.p12`)
- Service account files

### Protected Files

The global `.gitignore` automatically protects:

```
.env
.env.*
*.env
.env.backup
secrets/
*.secret
*.key
*.pem
credentials.json
service-account.json
```

### Setting Up Environment Variables

Each plugin has an `.env.example` file showing required variables:

#### WhatsApp Plugin
```bash
cd whatsapp_plugin
cp .env.example .env
# Edit .env with your actual credentials
```

#### Gmail/SES Plugin
```bash
cd gmail_ses_plugin
cp .env.example .env
# Edit .env with your actual credentials
```

### Environment Variable Checklist

Before deploying, ensure:

- [ ] All `.env` files are listed in `.gitignore`
- [ ] No secrets in `.env.example` files
- [ ] `.env.example` files are committed (they're safe)
- [ ] Actual `.env` files are NOT committed
- [ ] Production secrets use environment variables or secret managers

### Verifying No Secrets Are Committed

Check what will be committed:
```bash
git status
git diff --cached
```

Check if .env is ignored:
```bash
git check-ignore -v .env
git check-ignore -v whatsapp_plugin/.env
git check-ignore -v gmail_ses_plugin/.env
```

### If You Accidentally Committed Secrets

1. **Immediately rotate all exposed credentials**
2. Remove from git history:
```bash
# Remove file from git but keep locally
git rm --cached .env

# Or use git-filter-repo to remove from history
git filter-repo --path .env --invert-paths
```

3. **Force push** (if repository is private and you're the only user):
```bash
git push --force
```

4. **Notify your team** if it's a shared repository

### Best Practices

#### Development
- Use `.env` files for local development
- Never share `.env` files via email/chat
- Use different credentials for dev/staging/prod
- Rotate credentials regularly

#### Production
- Use AWS Secrets Manager, Azure Key Vault, or similar
- Set environment variables in deployment platform
- Use IAM roles instead of access keys when possible
- Enable audit logging for secret access

#### Code Reviews
- Check for hardcoded secrets before committing
- Review `.gitignore` changes carefully
- Ensure `.env.example` has no real values

### Secret Scanning

Consider using tools to scan for secrets:

```bash
# Install git-secrets
git secrets --install
git secrets --register-aws

# Scan repository
git secrets --scan
```

### Credential Rotation Schedule

| Credential Type | Rotation Frequency |
|----------------|-------------------|
| Development API keys | Every 90 days |
| Production API keys | Every 30 days |
| Database passwords | Every 90 days |
| Access tokens | When compromised |
| Service accounts | Every 180 days |

### Emergency Response

If secrets are exposed:

1. **Rotate immediately** - Don't wait
2. **Check access logs** - Look for unauthorized use
3. **Notify security team** - If applicable
4. **Document incident** - For future prevention
5. **Review access controls** - Prevent recurrence

### Reporting Security Issues

If you discover a security vulnerability:

1. **Do NOT** create a public GitHub issue
2. Email security contact (add your email here)
3. Include details but not the actual secrets
4. Wait for response before disclosing

## Additional Security Measures

### File Permissions

Ensure `.env` files have restricted permissions:

```bash
# Linux/Mac
chmod 600 .env

# Windows (PowerShell)
icacls .env /inheritance:r /grant:r "$env:USERNAME:(R,W)"
```

### Git Hooks

Add a pre-commit hook to prevent committing secrets:

```bash
# .git/hooks/pre-commit
#!/bin/sh
if git diff --cached --name-only | grep -q "\.env$"; then
    echo "Error: Attempting to commit .env file!"
    exit 1
fi
```

### IDE Configuration

Configure your IDE to:
- Highlight `.env` files
- Warn when editing sensitive files
- Exclude `.env` from search results

### Backup Security

When backing up:
- Exclude `.env` files from backups
- Encrypt backups containing configuration
- Store backups securely
- Test backup restoration regularly

## Compliance

### Data Protection
- Follow GDPR/CCPA requirements
- Encrypt sensitive data at rest
- Use TLS for data in transit
- Implement data retention policies

### Access Control
- Use principle of least privilege
- Implement role-based access control
- Audit access to sensitive resources
- Revoke access when no longer needed

### Logging
- Log access to sensitive operations
- Don't log secrets or PII
- Implement log retention policies
- Monitor logs for suspicious activity

## Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [AWS Security Best Practices](https://aws.amazon.com/security/best-practices/)
- [GitHub Secret Scanning](https://docs.github.com/en/code-security/secret-scanning)
- [Git-secrets Tool](https://github.com/awslabs/git-secrets)

## Questions?

If you have security questions or concerns, contact the security team or project maintainers.
