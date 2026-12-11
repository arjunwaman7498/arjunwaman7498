const username = "arjunwaman7498";
const token = process.env.GITHUB_TOKEN;
const headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
async function api(path) {
  const response = await fetch("https://api.github.com" + path, { headers });
  if (!response.ok) throw new Error("GitHub API " + response.status + " for " + path);
  return response.json();
}
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;" }[c]));
const start = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="220" viewBox="0 0 800 220"><defs><linearGradient id="g" x1="0" x2="1"><stop stop-color="#7c3aed"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs><rect width="800" height="220" rx="18" fill="#0d1117" stroke="#30363d"/>';
const end = "</svg>";
const text = (x,y,size,value,fill="#e6edf3",weight=400) => '<text x="' + x + '" y="' + y + '" fill="' + fill + '" font-family="Segoe UI,Arial,sans-serif" font-size="' + size + '" font-weight="' + weight + '">' + esc(value) + "</text>";
const bar = (x,y,w,pct) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="8" rx="4" fill="#30363d"/><rect x="' + x + '" y="' + y + '" width="' + Math.max(2,w*pct) + '" height="8" rx="4" fill="url(#g)"/>';
const user = await api("/users/" + username);
const repos = await api("/users/" + username + "/repos?per_page=100&type=owner&sort=updated");
const nonFork = repos.filter(r => !r.fork);
const stars = nonFork.reduce((n,r) => n + r.stargazers_count, 0);
const forks = nonFork.reduce((n,r) => n + r.forks_count, 0);
const totalSize = nonFork.reduce((n,r) => n + r.size, 0);
const stats = start + text(32,42,20,"GITHUB OVERVIEW","#8b949e",600) + text(32,93,34,nonFork.length,"#ffffff",700) + text(32,119,13,"PUBLIC REPOSITORIES") + text(285,93,34,user.followers,"#ffffff",700) + text(285,119,13,"FOLLOWERS") + text(535,93,34,stars,"#ffffff",700) + text(535,119,13,"TOTAL STARS") + '<path d="M32 150H768" stroke="#30363d"/>' + text(32,184,14,"Forks: " + forks) + text(285,184,14,"Public repository data") + text(535,184,14,"Updated automatically") + end;
const languageTotals = {};
for (const repo of nonFork) {
  if (!repo.languages_url) continue;
  const response = await fetch(repo.languages_url, { headers });
  if (response.ok) for (const [language,bytes] of Object.entries(await response.json())) languageTotals[language] = (languageTotals[language] || 0) + bytes;
}
const languages = Object.entries(languageTotals).sort((a,b) => b[1]-a[1]).slice(0,6);
const totalBytes = languages.reduce((n,item) => n + item[1],0) || 1;
let languageSvg = start + text(32,42,20,"TOP LANGUAGES","#8b949e",600);
languages.forEach(([name,bytes],i) => { const y=78+i*23; const pct=bytes/totalBytes; languageSvg += text(32,y,13,name) + bar(250,y-10,470,pct) + text(735,y,12,Math.round(pct*100)+"%","#8b949e"); });
languageSvg += end;
const events = await api("/users/" + username + "/events/public?per_page=100");
const activeDays = [...new Set(events.map(e => e.created_at.slice(0,10)))].sort().reverse();
let streak = 0;
if (activeDays.length) {
  const day = new Date(); day.setUTCHours(0,0,0,0);
  const today = day.toISOString().slice(0,10);
  const yesterdayDate = new Date(day); yesterdayDate.setUTCDate(yesterdayDate.getUTCDate()-1);
  const yesterday = yesterdayDate.toISOString().slice(0,10);
  if (activeDays[0] === today || activeDays[0] === yesterday) {
    let cursor = new Date(activeDays[0] + "T00:00:00Z");
    for (const date of activeDays) {
      if (date !== cursor.toISOString().slice(0,10)) break;
      streak++; cursor.setUTCDate(cursor.getUTCDate()-1);
    }
  }
}
const streakSvg = start + text(32,42,20,"PUBLIC ACTIVITY STREAK","#8b949e",600) + text(32,125,64,streak,"#ffffff",700) + text(170,112,18,"consecutive active days") + text(32,175,13,"Based on recent public GitHub events; not the private contribution graph.","#8b949e") + end;

/* Lifetime public + private contribution history. Updated after GH_CONTRIBUTIONS_TOKEN setup.
   Private counts are anonymized by GitHub and require a user-authorized token
   with read:user scope, stored as the GH_CONTRIBUTIONS_TOKEN Actions secret. */
const contributionToken = process.env.GH_CONTRIBUTIONS_TOKEN;
let lifetimeSvg;
if (contributionToken) {
  const graphql = async (query) => {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: "Bearer " + contributionToken, "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
    const result = await response.json();
    if (!response.ok || result.errors) throw new Error("GitHub contribution GraphQL request failed: " + JSON.stringify(result.errors || result));
    return result.data.user;
  };
  const account = await graphql('{ user(login: "' + username + '") { createdAt } }');
  const firstYear = Number(account.createdAt.slice(0, 4));
  const currentYear = new Date().getUTCFullYear();
  const yearly = [];
  for (let year = firstYear; year <= currentYear; year++) {
    const from = year + "-01-01T00:00:00Z";
    const to = year + "-12-31T23:59:59Z";
    const data = await graphql('{ user(login: "' + username + '") { contributionsCollection(from: "' + from + '", to: "' + to + '") { restrictedContributionsCount contributionCalendar { totalContributions } } } }');
    const calendar = data.contributionsCollection.contributionCalendar;
    const privateCount = data.contributionsCollection.restrictedContributionsCount;
    const totalCount = calendar.totalContributions;
    yearly.push({ year, publicCount: Math.max(0, totalCount - privateCount), privateCount, totalCount });
  }
  const totals = yearly.reduce((a, row) => ({
    publicCount: a.publicCount + row.publicCount,
    privateCount: a.privateCount + row.privateCount,
    totalCount: a.totalCount + row.totalCount
  }), { publicCount: 0, privateCount: 0, totalCount: 0 });
  const height = 190 + yearly.length * 34;
  lifetimeSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="' + height + '" viewBox="0 0 800 ' + height + '"><rect width="800" height="' + height + '" rx="18" fill="#0d1117" stroke="#30363d"/>' +
    text(28,34,18,"LIFETIME CONTRIBUTIONS · PUBLIC + PRIVATE","#8b949e",600) +
    text(28,82,34,totals.totalCount.toLocaleString("en-US"),"#ffffff",700) +
    text(28,106,11,"TOTAL CONTRIBUTIONS · ALL YEARS") +
    text(285,82,25,totals.publicCount.toLocaleString("en-US"),"#58a6ff",700) +
    text(285,106,11,"PUBLIC") +
    text(520,82,25,totals.privateCount.toLocaleString("en-US"),"#a371f7",700) +
    text(520,106,11,"PRIVATE · ANONYMIZED") +
    '<path d="M28 125H772" stroke="#30363d"/>' +
    text(28,148,11,"YEAR","#8b949e",600) +
    text(260,148,11,"PUBLIC","#58a6ff",600) +
    text(455,148,11,"PRIVATE","#a371f7",600) +
    text(650,148,11,"TOTAL","#8b949e",600);
  yearly.forEach((row, i) => {
    const y = 174 + i * 34;
    lifetimeSvg += text(28,y,14,row.year) +
      text(260,y,14,row.publicCount.toLocaleString("en-US")) +
      text(455,y,14,row.privateCount.toLocaleString("en-US")) +
      text(650,y,14,row.totalCount.toLocaleString("en-US"));
    if (i < yearly.length - 1) lifetimeSvg += '<path d="M28 ' + (y+10) + 'H772" stroke="#21262d"/>';
  });
  lifetimeSvg += text(28,height-15,10,"Private contribution counts are anonymized by GitHub; no private repository names or details are shown.","#8b949e") + end;
} else {
  lifetimeSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="150" viewBox="0 0 800 150"><rect width="800" height="150" rx="18" fill="#0d1117" stroke="#30363d"/>' +
    text(28,42,18,"LIFETIME CONTRIBUTIONS · PUBLIC + PRIVATE","#8b949e",600) +
    text(28,82,14,"Connect the GH_CONTRIBUTIONS_TOKEN repository secret to publish lifetime totals.") +
    text(28,112,11,"Use a GitHub token with read:user scope. The token is stored in Actions secrets, never in this repository.","#8b949e") + end;
}
await import("node:fs/promises").then(fs => fs.writeFile("assets/lifetime-contributions.svg", lifetimeSvg));

const projects = [
  ["online-job-portal-ai","ONLINE JOB PORTAL AI","Full-stack recruitment platform"],
  ["aura-fashion-store","AURA FASHION STORE","E-commerce · React · Node.js"],
  ["astrratech-learning-academy","ASTRATECH LEARNING ACADEMY","Learning platform"],
  ["nova-ai-platform","NOVA AI PLATFORM","AI productivity platform"]
];
for (const [repoName,title,subtitle] of projects) {
  const repo = await api("/repos/" + username + "/" + repoName);
  const card = '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="150" viewBox="0 0 420 150"><defs><linearGradient id="p" x1="0" x2="1"><stop stop-color="#7c3aed"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs><rect width="420" height="150" rx="16" fill="#0d1117" stroke="#30363d"/><rect x="0" y="0" width="6" height="150" rx="3" fill="url(#p)"/>' + text(25,42,17,title,"#e6edf3",700) + text(25,70,12,subtitle,"#8b949e") + text(25,112,13,"★ " + repo.stargazers_count + "    ⑂ " + repo.forks_count + "     " + (repo.language || "Multiple technologies"),"#c9d1d9") + text(25,135,10,"github.com/" + username + "/" + repoName,"#58a6ff") + "</svg>";
  await import("node:fs/promises").then(fs => fs.writeFile("assets/project-" + repoName + ".svg", card));
}
const activityCounts = {};
for (const event of events) {
  const day = event.created_at.slice(0,10);
  activityCounts[day] = (activityCounts[day] || 0) + 1;
}
const cell = (x,y,count) => '<rect x="' + x + '" y="' + y + '" width="10" height="10" rx="2" fill="' + (count === 0 ? '#161b22' : count === 1 ? '#0e4429' : count < 4 ? '#006d32' : count < 7 ? '#26a641' : '#39d353') + '"/>';
let activitySvg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="150" viewBox="0 0 800 150"><rect width="800" height="150" rx="18" fill="#0d1117" stroke="#30363d"/>' + text(24,30,15,"RECENT PUBLIC GITHUB ACTIVITY","#8b949e",600);
for (let i=0;i<84;i++) {
  const date = new Date(); date.setUTCHours(0,0,0,0); date.setUTCDate(date.getUTCDate() - (83-i));
  const key = date.toISOString().slice(0,10);
  activitySvg += cell(24 + Math.floor(i/12)*15, 43 + (i%12)*8, activityCounts[key] || 0);
}
activitySvg += text(24,146,10,"Recent public events only · GitHub's private contribution totals are not exposed by this public endpoint.","#8b949e") + end;
const fs = await import("node:fs/promises");
await fs.writeFile("assets/public-activity.svg", activitySvg);
await fs.writeFile("assets/github-stats.svg", stats);
await fs.writeFile("assets/top-languages.svg", languageSvg);
await fs.writeFile("assets/activity-streak.svg", streakSvg);
