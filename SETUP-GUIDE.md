# Put your visa website online for free (about 20 minutes)

You need: a free GitHub account and this folder (unzipped). No coding.

---

## Step 1: Create a free GitHub account
Go to **github.com** → **Sign up**. Choose a username carefully. Your free website address will be
`https://apurva1397ap.github.io/Entry-Check/`.

## Step 2: Create the project ("repository")
1. Top-right **+** → **New repository**
2. Repository name: `entry-check` (or any name you like)
3. Choose **Public** (free websites need public)
4. Don't tick any boxes → **Create repository**

## Step 3: Upload the files
1. On the new empty repository page, click **"uploading an existing file"**
2. Open the unzipped `entry-check` folder on your computer, select **everything inside it** (including the `.github` folder*), and drag it all into the browser
3. Click **Commit changes**

\*The `.github` folder can be hidden. **Mac:** press `Cmd + Shift + .` in Finder to show hidden files. **Windows:** File Explorer → View → tick "Hidden items".
If it still doesn't upload, see "If the .github folder didn't upload" at the bottom.

## Step 4: Turn on the website
1. In your repository: **Settings** → **Pages** (left menu)
2. Under **Source**, choose **GitHub Actions**
3. Go to the **Actions** tab → click **Deploy site** → **Run workflow** → green **Run workflow** button
4. Wait about 1 minute for the green tick. Your site is live at `https://apurva1397ap.github.io/Entry-Check/`

## Step 5: Give the update agent its free AI key (needed for automatic updates)
1. Go to **aistudio.google.com/apikey** (sign in with Google) → **Create API key** → copy it
2. In GitHub: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**
3. Name: `GEMINI_API_KEY`. Secret: paste the key → **Add secret**

Without this key the agent still checks pages and links every day, but it can't update rules by itself. It sends every change to you instead.
The free Gemini tier is plenty: the agent only calls it when an official page actually changes (usually a few times a month).

## Step 6: Start the daily update agent
**Actions** tab → **Daily update agent** → **Run workflow**.
The first run only saves a copy of each official page. From then on it runs every morning by itself.
Click **Watch** (top of the repository) → **All activity** so GitHub emails you when it needs you.

**Choose how bold it is (optional):** **Settings → Secrets and variables → Actions → Variables tab → New repository variable**, name `AGENT_MODE`:
- `safe` (the default, recommended): it updates stays, day limits, conditions and "change announced" warnings by itself; it sends you big changes (a route ending, a switch to a different visa type) to confirm with one edit.
- `all`: it applies big changes by itself too, as long as both safety checks pass.

---

## Step 7: Turn on traveller reports (optional, 1 minute)
Open `assets/tools.js` on GitHub → pencil icon → change `REPO: ""` to `REPO: "YOUR-USERNAME/entry-check"` → Commit.

## What happens every day (automatically)
1. 06:17 UK time (07:17 in summer): the agent re-reads every official page behind your rules.
2. Page unchanged: the rule is marked "official page re-checked today".
3. Page changed: Gemini reads the change and proposes exact edits, each with a word-for-word quote from the official page.
4. Safety checks: the quote must really be on the page, numbers must match the quote, values must be valid, and a second Gemini "fact-check" must agree.
5. Passed and small: the agent edits `data/rules.json`, adds a line to the Updates page and RSS feed (marked "auto"), and the site redeploys by itself.
6. Big or not proven: you get a GitHub Issue (and email) titled **Review: …** with the ready-made edit and the quote. Copy it into `data/rules.json` and commit.
7. Every apply link is tested. If an official page moved to a new address on the same government website, the link is fixed by itself.
8. Every Monday the global dataset refreshes by itself. If a rule hasn't been verified for 90 days, you get a reminder.
9. The Updates page shows what the agent did. To undo an automatic edit: **Code → data/rules.json → History**, open the agent's commit and **Revert**, or just edit the value back.

## Optional: your own domain name
Buy a domain (around £10 a year, e.g. from Cloudflare or Namecheap). Then go to **Settings → Pages → Custom domain** and follow GitHub's instructions.

## If the .github folder didn't upload
In your repository click **Add file → Create new file**, type the name `.github/workflows/deploy.yml`, paste in the contents of that file from your computer and commit. Do the same for `update-agent.yml` and `refresh-base.yml`.
