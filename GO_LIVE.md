# Production Deployment Guide - Security Improvements

## ⚠️ CRITICAL: Read This First

**IMPORTANT:** Deploying these changes will **invalidate all existing user sessions**. All users will need to log in again.

**Downtime:** Zero downtime expected, but users will be logged out.

**Rollback Plan:** Keep the previous deployment ready for quick rollback if needed.

---

## Pre-Deployment Checklist

### 1. Local Testing (Do this first!)

- [ ] All changes are committed to version control
- [ ] Run type checking: `npm run typecheck`
- [ ] Run linting: `npm run lint`
- [ ] Test locally: `npm run dev`
- [ ] Test login flow with Twitch (if possible locally)
- [ ] Test login flow with YouTube (if possible locally)
- [ ] Test API endpoints (create content, comment, vote)
- [ ] Verify no console errors in browser

---

## Step 1: Generate SESSION_SECRET

This is **CRITICAL** - your application will not work without it.

### Generate a secure secret:

```bash
# Option 1: Using OpenSSL (recommended)
openssl rand -hex 32

# Option 2: Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Option 3: Using Python
python3 -c "import secrets; print(secrets.token_hex(32))"
```

**Example output:** `a1b2c3d4e5f6...` (64 hex characters)

**⚠️ IMPORTANT:**

- Save this secret securely (password manager, secure notes, etc.)
- DO NOT commit this to Git
- DO NOT share this publicly
- You'll need it for both staging and production

---

## Step 2: Configure Cloudflare Workers Secrets

### Set the SESSION_SECRET in Cloudflare:

```bash
# For production environment
wrangler secret put SESSION_SECRET

# When prompted, paste your generated secret
# Press Enter
```

**Verify it's set:**

```bash
# List secrets (won't show values, just names)
wrangler secret list
```

You should see `SESSION_SECRET` in the list.

---

## Step 3: Verify Environment Variables

Check your `wrangler.toml` and ensure these are configured (values should be in Cloudflare dashboard, not in the file):

### Required secrets (set via `wrangler secret put`):

- ✅ `SESSION_SECRET` (just set this in Step 2)
- ✅ `TWITCH_CLIENT_SECRET`
- ✅ `YOUTUBE_CLIENT_SECRET`

### Required environment variables (can be in wrangler.toml or dashboard):

- ✅ `TWITCH_CLIENT_ID`
- ✅ `YOUTUBE_CLIENT_ID`
- ✅ `THEPRIMEAGEN_TWITCH_ID`
- ✅ `SITE_NAME`

**Check in Cloudflare Dashboard:**

1. Go to Workers & Pages
2. Select your worker
3. Go to Settings → Variables and Secrets
4. Verify all secrets are present (they'll show as "encrypted")

---

## Step 4: Database Verification

### Check your D1 database is properly configured:

```bash
# List your D1 databases
wrangler d1 list

# Verify the database binding in wrangler.toml matches
# Look for: [[d1_databases]] section
```

**No schema changes are needed** - the session table structure remains the same.

### Optional: Verify database connectivity:

```bash
# Test query on production database
wrangler d1 execute theprimeagen-db --remote --command "SELECT COUNT(*) FROM users"
```

---

## Step 5: Pre-Deploy Testing (Staging)

If you have a staging environment, deploy there first:

```bash
# Deploy to staging
wrangler deploy --env staging

# Or if you don't have separate environments, deploy to production
# (but test thoroughly after!)
```

### Test these flows on staging:

1. **Login Flows:**
   - [ ] Login with Twitch works
   - [ ] Login with YouTube works
   - [ ] Logout works
   - [ ] Can access authenticated routes after login

2. **Session Security:**
   - [ ] Sessions persist across page refreshes
   - [ ] Invalid/tampered cookies are rejected
   - [ ] Logged in as the correct user

3. **API Endpoints:**
   - [ ] Can submit content (POST /api/content)
   - [ ] Can post comments (POST /api/comments)
   - [ ] Can vote (POST /api/vote)
   - [ ] Validation errors are user-friendly

4. **Embeds:**
   - [ ] Twitter embeds load correctly
   - [ ] YouTube embeds load correctly
   - [ ] No CSP violations in console

5. **Security Headers:**
   - [ ] Check headers at https://securityheaders.com/
   - [ ] Should get A or A+ rating

---

## Step 6: Production Deployment

### 6.1. Final Pre-Flight Checks

- [ ] All secrets are set in Cloudflare
- [ ] Staging tests passed (if applicable)
- [ ] Type checking passed locally
- [ ] Git is up to date with latest changes
- [ ] You have the previous deployment version noted for rollback

### 6.2. Deploy to Production

```bash
# Build and deploy to production
npm run deploy

# This runs: wrangler deploy
```

**Watch the deployment output carefully:**

- Should see "Published" message
- Should show the worker URL
- No errors should appear

### 6.3. Immediate Post-Deploy Verification

**Within 2 minutes of deployment:**

1. **Check the site loads:**

   ```bash
   curl -I https://your-domain.com
   ```

2. **Verify security headers are present:**

   ```bash
   curl -I https://your-domain.com | grep -E "(Strict-Transport|Content-Security|X-Frame)"
   ```

3. **Test login immediately:**
   - Go to your production site
   - Click "Login with Twitch" or "Login with YouTube"
   - Complete OAuth flow
   - Verify you're logged in
   - Check browser console for errors

4. **Test session persistence:**
   - Refresh the page
   - Verify you're still logged in
   - Navigate to different pages
   - Verify session persists

---

## Step 7: Post-Deployment Monitoring

### First 30 Minutes - Critical Monitoring

Monitor these metrics:

1. **Error Rate:**

   ```bash
   # Check Cloudflare Workers logs
   wrangler tail --env production
   ```

2. **Login Success Rate:**
   - Monitor authentication callback endpoints
   - Look for OAuth errors
   - Check session creation

3. **User Reports:**
   - Watch Discord/Slack/Support channels
   - Look for login issues
   - Monitor social media mentions

### Common Issues and Solutions:

**Issue:** "Authentication failed" errors

- **Solution:** Verify SESSION_SECRET is set correctly
- **Check:** `wrangler secret list` shows SESSION_SECRET

**Issue:** Twitter/YouTube embeds not loading

- **Solution:** Check CSP headers, may need to adjust
- **Fix:** Update CSP in `src/index.tsx:50-60`

**Issue:** Users can't log in

- **Solution:** Check OAuth credentials are correct
- **Verify:** Callback URLs match in Twitch/YouTube apps

**Issue:** "Invalid input" errors on API calls

- **Solution:** Check Zod validation schemas
- **Debug:** Look at request body format

---

## Step 8: User Communication

### Notify Users (Recommended)

Post an announcement:

```
🔒 Security Update Deployed!

We've deployed important security improvements to protect your account:
- Enhanced session security with cryptographic signing
- Improved input validation
- Additional security headers

⚠️ You'll need to log in again (one time)

All existing sessions have been invalidated as part of this security upgrade.
Simply log in again with Twitch or YouTube - your data is safe!
```

### Where to post:

- [ ] Website banner (if applicable)
- [ ] Discord announcement
- [ ] Twitter/Social media
- [ ] Email (if you collect emails)

---

## Rollback Plan

If critical issues occur, here's how to rollback:

### Option 1: Rollback via Cloudflare Dashboard

1. Go to Cloudflare Workers Dashboard
2. Select your worker
3. Go to "Deployments" tab
4. Find the previous deployment
5. Click "Rollback to this deployment"

### Option 2: Rollback via Wrangler

```bash
# Get list of deployments
wrangler deployments list

# Rollback to previous version
wrangler rollback --message "Rolling back security update"
```

### Option 3: Redeploy Previous Code

```bash
# If you tagged your previous release
git checkout v1.0.0  # or your previous version tag
npm run deploy
git checkout main    # return to main branch
```

### After Rollback:

- [ ] Investigate the issue
- [ ] Fix the problem
- [ ] Test thoroughly
- [ ] Redeploy when ready

---

## Step 9: Verify Everything Works

### Complete Verification Checklist:

**Authentication (Critical):**

- [ ] Can log in with Twitch
- [ ] Can log in with YouTube
- [ ] Can log out
- [ ] Session persists across refreshes
- [ ] Session expires after 30 days (check logs)

**Authorization (Critical):**

- [ ] Regular users can vote
- [ ] Regular users can comment
- [ ] Regular users can submit content
- [ ] Admins can accept/reject content
- [ ] Low karma users are blocked from posting

**Security Headers (High Priority):**

- [ ] Check at https://securityheaders.com/
- [ ] X-Frame-Options: DENY present
- [ ] Strict-Transport-Security present
- [ ] Content-Security-Policy present

**Functionality (High Priority):**

- [ ] Content submission works
- [ ] Comments work
- [ ] Voting works
- [ ] Twitter embeds display
- [ ] YouTube embeds display

**User Experience (Medium Priority):**

- [ ] No console errors
- [ ] Page loads fast
- [ ] Mobile works correctly
- [ ] All pages render correctly

---

## Troubleshooting Guide

### Error: "Session validation failed"

**Cause:** SESSION_SECRET not set or incorrect

**Fix:**

```bash
wrangler secret put SESSION_SECRET
# Enter your secret when prompted
```

### Error: "Invalid input" on API calls

**Cause:** Zod validation failing

**Debug:**

1. Check request payload format
2. Verify field names match schema
3. Check max lengths aren't exceeded

**Example fix:** Title must be ≤300 chars

### Error: CSP violations in console

**Cause:** Content-Security-Policy blocking resources

**Fix:** Update CSP in `src/index.tsx`:

```typescript
// Add domains to CSP as needed
"script-src 'self' 'unsafe-inline' https://trusted-domain.com; ";
```

### Error: OAuth callback fails

**Cause:** Redirect URI mismatch

**Fix:**

1. Check Twitch Developer Console → OAuth Redirect URLs
2. Check YouTube API Console → Authorized redirect URIs
3. Ensure they match your production domain

### High error rate in logs

**Immediate Action:**

1. Check `wrangler tail` for specific errors
2. Roll back if critical
3. Fix and redeploy

---

## Performance Expectations

### Expected Behavior:

- **Response Time:** No change (HMAC signing adds <1ms)
- **Session Creation:** Slightly slower (~5ms) due to signing
- **Session Validation:** Slightly slower (~5ms) due to verification
- **Overall Impact:** Negligible (users won't notice)

### Monitor These Metrics:

- Request latency (should remain <100ms for most requests)
- Error rate (should be <0.1%)
- Login success rate (should be >99%)

---

## Security Verification

### Run Security Checks:

1. **Security Headers:**

   ```bash
   curl -I https://your-domain.com | grep -i security
   ```

2. **Cookie Security:**
   - Open browser DevTools → Application → Cookies
   - Verify `session_id` cookie:
     - ✅ HttpOnly flag set
     - ✅ Secure flag set
     - ✅ SameSite = Lax

3. **SSL/TLS:**
   - Check at https://www.ssllabs.com/ssltest/
   - Should get A or A+ rating

4. **Overall Security:**
   - Check at https://observatory.mozilla.org/
   - Should get at least B+ rating

---

## Documentation Updates

After successful deployment:

- [ ] Update internal documentation with SESSION_SECRET location
- [ ] Document rollback procedure for team
- [ ] Update runbooks with new troubleshooting steps
- [ ] Tag this release in Git: `git tag -a v2.0.0 -m "Security improvements"`
- [ ] Push tags: `git push --tags`

---

## Success Criteria

Deployment is successful when:

- ✅ Users can log in with Twitch
- ✅ Users can log in with YouTube
- ✅ Sessions persist across requests
- ✅ No spike in error rates
- ✅ Security headers present
- ✅ All functionality works (voting, comments, content)
- ✅ No user complaints about critical issues
- ✅ Security score improved at securityheaders.com

---

## Timeline Estimate

| Phase                     | Duration     | Notes                           |
| ------------------------- | ------------ | ------------------------------- |
| Pre-deployment prep       | 15 min       | Generate secrets, verify config |
| Set environment variables | 5 min        | Wrangler secret setup           |
| Deploy to production      | 2 min        | `npm run deploy`                |
| Immediate verification    | 5 min        | Test login, basic functionality |
| Monitoring (critical)     | 30 min       | Watch for issues                |
| Extended monitoring       | 2 hours      | Verify stability                |
| **Total**                 | **~3 hours** | With monitoring                 |

---

## Emergency Contacts

Before deploying, ensure you have:

- [ ] Access to Cloudflare dashboard
- [ ] `wrangler` CLI installed and authenticated
- [ ] Git access to rollback if needed
- [ ] Way to communicate with users (Discord, Twitter, etc.)
- [ ] Backup of SESSION_SECRET stored securely

---

## Post-Deployment Tasks (Next Day)

After 24 hours of stable operation:

- [ ] Review error logs for any patterns
- [ ] Check session creation rate (should be normal)
- [ ] Verify no user complaints
- [ ] Update changelog
- [ ] Mark deployment as successful
- [ ] Schedule follow-up security review (30 days)

---

## Questions Before Deployment?

Review these documents:

- `SECURITY_IMPROVEMENTS.md` - Detailed explanation of changes
- `README.md` - General project setup (if exists)
- `wrangler.toml` - Environment configuration

---

## Ready to Deploy?

**Final Checklist:**

- [ ] SESSION_SECRET generated and set
- [ ] All tests pass locally
- [ ] You've read this entire document
- [ ] Rollback plan is clear
- [ ] Monitoring is ready
- [ ] You have 3 hours for monitoring
- [ ] Team is aware of deployment

**If all boxes are checked, you're ready to deploy!**

```bash
npm run deploy
```

**Good luck! 🚀**

---

## Post-Deployment Report Template

After successful deployment, document:

```markdown
## Deployment Report - Security Improvements

**Date:** [DATE]
**Deployed by:** [NAME]
**Version:** v2.0.0
**Duration:** [START TIME] to [END TIME]

### Deployment Steps Completed:

- [x] SESSION_SECRET configured
- [x] Deployed to production
- [x] Verified login works
- [x] Monitored for [X] hours

### Issues Encountered:

- None / [List any issues]

### User Impact:

- All users logged out (expected)
- [x] users logged back in within first hour
- [x] support requests received

### Performance Metrics:

- Error rate: [X]%
- Average response time: [X]ms
- Login success rate: [X]%

### Status: ✅ Successful / ⚠️ Issues Found / ❌ Rolled Back

### Notes:

[Any additional observations]
```

---

**Remember:** Security is an ongoing process. Schedule regular security reviews and keep dependencies updated!
