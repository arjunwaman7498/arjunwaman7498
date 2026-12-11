const username = "arjunwaman7498";
const token = process.env.GITHUB_TOKEN;
const headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
async function api(path) {
  const response = await fetch("https://api.github.com" + path, { headers });
  if (!response.ok) throw new Error("GitHub API " + response.status + " for " + path);
  return response.json();
}
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;" }[c]));
const start = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="220" viewBox="0 0 800 220"><defs><linearGradient id="g" x1="0" x2="1"><stop stop-color="#2DD4BF"/><stop offset="1" stop-color="#67E8F9"/></linearGradient></defs><rect width="800" height="220" rx="18" fill="#071F22" stroke="#17636A"/>';
const end = "</svg>";
const text = (x,y,size,value,fill="#D9FFFA",weight=400) => '<text x="' + x + '" y="' + y + '" fill="' + fill + '" font-family="Segoe UI,Arial,sans-serif" font-size="' + size + '" font-weight="' + weight + '">' + esc(value) + "</text>";
const bar = (x,y,w,pct) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="8" rx="4" fill="#17636A"/><rect x="' + x + '" y="' + y + '" width="' + Math.max(2,w*pct) + '" height="8" rx="4" fill="url(#g)"/>';
const user = await api("/users/" + username);
const repos = await api("/users/" + username + "/repos?per_page=100&type=owner&sort=updated");
const nonFork = repos.filter(r => !r.fork);
const stars = nonFork.reduce((n,r) => n + r.stargazers_count, 0);
const forks = nonFork.reduce((n,r) => n + r.forks_count, 0);
const totalSize = nonFork.reduce((n,r) => n + r.size, 0);
const stats = start + text(32,42,20,"GITHUB OVERVIEW","#8ABDB7",600) + text(32,93,34,nonFork.length,"#F0FDFA",700) + text(32,119,13,"PUBLIC REPOSITORIES") + text(285,93,34,user.followers,"#F0FDFA",700) + text(285,119,13,"FOLLOWERS") + text(535,93,34,stars,"#F0FDFA",700) + text(535,119,13,"TOTAL STARS") + '<path d="M32 150H768" stroke="#17636A"/>' + text(32,184,14,"Forks: " + forks) + text(285,184,14,"Public repository data") + text(535,184,14,"Updated automatically") + end;
const languageTotals = {};
for (const repo of nonFork) {
  if (!repo.languages_url) continue;
  const response = await fetch(repo.languages_url, { headers });
  if (response.ok) for (const [language,bytes] of Object.entries(await response.json())) languageTotals[language] = (languageTotals[language] || 0) + bytes;
}
const allLanguages = Object.entries(languageTotals).sort((a,b) => b[1]-a[1]);
const languages = allLanguages.slice(0,6);
const totalBytes = allLanguages.reduce((n,item) => n + item[1],0) || 1;
let languageSvg = start + text(32,42,20,"TOP LANGUAGES","#8ABDB7",600);
languages.forEach(([name,bytes],i) => { const y=78+i*23; const pct=bytes/totalBytes; languageSvg += text(32,y,13,name) + bar(250,y-10,470,pct) + text(735,y,12,(pct > 0 && Math.round(pct*100) === 0 ? "<1" : Math.round(pct*100))+"%","#8ABDB7"); });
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
const streakSvg = start + text(32,42,20,"PUBLIC ACTIVITY STREAK","#8ABDB7",600) + text(32,125,64,streak,"#F0FDFA",700) + text(170,112,18,"consecutive active days") + text(32,175,13,"Based on recent public GitHub events; not the private contribution graph.","#8ABDB7") + end;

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
  lifetimeSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="' + height + '" viewBox="0 0 800 ' + height + '"><rect width="800" height="' + height + '" rx="18" fill="#071F22" stroke="#17636A"/>' +
    text(28,34,18,"LIFETIME CONTRIBUTIONS · PUBLIC + PRIVATE","#8ABDB7",600) +
    text(28,82,34,totals.totalCount.toLocaleString("en-US"),"#F0FDFA",700) +
    text(28,106,11,"TOTAL CONTRIBUTIONS · ALL YEARS") +
    text(285,82,25,totals.publicCount.toLocaleString("en-US"),"#5EEAD4",700) +
    text(285,106,11,"PUBLIC") +
    text(520,82,25,totals.privateCount.toLocaleString("en-US"),"#22D3EE",700) +
    text(520,106,11,"PRIVATE · ANONYMIZED") +
    '<path d="M28 125H772" stroke="#17636A"/>' +
    text(28,148,11,"YEAR","#8ABDB7",600) +
    text(260,148,11,"PUBLIC","#5EEAD4",600) +
    text(455,148,11,"PRIVATE","#22D3EE",600) +
    text(650,148,11,"TOTAL","#8ABDB7",600);
  yearly.forEach((row, i) => {
    const y = 174 + i * 34;
    lifetimeSvg += text(28,y,14,row.year) +
      text(260,y,14,row.publicCount.toLocaleString("en-US")) +
      text(455,y,14,row.privateCount.toLocaleString("en-US")) +
      text(650,y,14,row.totalCount.toLocaleString("en-US"));
    if (i < yearly.length - 1) lifetimeSvg += '<path d="M28 ' + (y+10) + 'H772" stroke="#17464A"/>';
  });
  lifetimeSvg += text(28,height-15,10,"Private contribution counts are anonymized by GitHub; no private repository names or details are shown.","#8ABDB7") + end;
} else {
  lifetimeSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="150" viewBox="0 0 800 150"><rect width="800" height="150" rx="18" fill="#071F22" stroke="#17636A"/>' +
    text(28,42,18,"LIFETIME CONTRIBUTIONS · PUBLIC + PRIVATE","#8ABDB7",600) +
    text(28,82,14,"Connect the GH_CONTRIBUTIONS_TOKEN repository secret to publish lifetime totals.") +
    text(28,112,11,"Use a GitHub token with read:user scope. The token is stored in Actions secrets, never in this repository.","#8ABDB7") + end;
}
await import("node:fs/promises").then(fs => fs.writeFile("assets/lifetime-contributions.svg", lifetimeSvg));

const projects = [
  { repo:"online-job-portal-ai", title:"ONLINE JOB PORTAL AI", subtitle:"A smarter hiring workflow, from discovery to application.", category:"FULL-STACK PRODUCT", code:"01", tags:["REACT","NODE.JS","MONGODB"], accent:"#5EEAD4" },
  { repo:"aura-fashion-store", title:"AURA FASHION STORE", subtitle:"A digital storefront designed around the shopping experience.", category:"COMMERCE EXPERIENCE", code:"02", tags:["E-COMMERCE","WEB APP","FULL STACK"], accent:"#67E8F9" },
  { repo:"astrratech-learning-academy", title:"ASTRATECH LEARNING ACADEMY", subtitle:"A learning platform built to bring education online.", category:"EDTECH PLATFORM", code:"03", tags:["EDUCATION","RESPONSIVE UI","PLATFORM"], accent:"#2DD4BF" },
  { repo:"nova-ai-platform", title:"NOVA AI PLATFORM", subtitle:"An AI-focused platform with a modern product interface.", category:"AI PRODUCT", code:"04", tags:["ARTIFICIAL INTELLIGENCE","PRODUCT UI","WEB"], accent:"#A5F3FC" }
];
for (const project of projects) {
  const repo = await api("/repos/" + username + "/" + project.repo);
  const chips = project.tags.map((tag, i) => '<rect x="' + (26 + project.tags.slice(0,i).reduce((n,t) => n + Math.max(58,t.length*6.2+20),0)) + '" y="139" width="' + Math.max(58,tag.length*6.2+20) + '" height="22" rx="11" fill="#10383B" stroke="#205C60"/><text x="' + (36 + project.tags.slice(0,i).reduce((n,t) => n + Math.max(58,t.length*6.2+20),0)) + '" y="154" fill="#B8EDE6" font-family="Segoe UI,Arial,sans-serif" font-size="9" letter-spacing=".5">' + esc(tag) + '</text>').join("");
  const card = '<svg xmlns="http://www.w3.org/2000/svg" width="560" height="190" viewBox="0 0 560 190"><defs><linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + project.accent + '"/><stop offset="1" stop-color="#0F766E"/></linearGradient><radialGradient id="glow"><stop stop-color="' + project.accent + '" stop-opacity=".22"/><stop offset="1" stop-color="' + project.accent + '" stop-opacity="0"/></radialGradient></defs><rect x="1" y="1" width="558" height="188" rx="18" fill="#061B1E" stroke="#17636A"/><ellipse cx="510" cy="18" rx="125" ry="90" fill="url(#glow)"><animate attributeName="opacity" values=".45;.9;.45" dur="5s" repeatCount="indefinite"/></ellipse><path d="M18 18V172" stroke="url(#edge)" stroke-width="3" stroke-linecap="round"/><text x="32" y="31" fill="' + project.accent + '" font-family="Segoe UI,Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="2">' + project.category + '</text><text x="525" y="34" fill="#477D7C" font-family="Segoe UI,Arial,sans-serif" font-size="12" text-anchor="end">' + project.code + ' / 04</text><text x="32" y="75" fill="#E6FFFB" font-family="Segoe UI,Arial,sans-serif" font-size="21" font-weight="700">' + project.title + '</text><text x="32" y="101" fill="#91BDB8" font-family="Segoe UI,Arial,sans-serif" font-size="12">' + esc(project.subtitle) + '</text>' + chips + '<path d="M32 174H528" stroke="#164448"/><text x="32" y="185" fill="#6FAAA4" font-family="Segoe UI,Arial,sans-serif" font-size="9">★ ' + repo.stargazers_count + '   ·   FORKS ' + repo.forks_count + '   ·   ' + esc(repo.language || "MULTI-TECH") + '</text><circle cx="522" cy="174" r="4" fill="' + project.accent + '"><animate attributeName="opacity" values="1;.3;1" dur="2s" repeatCount="indefinite"/></circle></svg>';
  await import("node:fs/promises").then(fs => fs.writeFile("assets/project-" + project.repo + ".svg", card));
}
const activityCounts = {};
for (const event of events) {
  const day = event.created_at.slice(0,10);
  activityCounts[day] = (activityCounts[day] || 0) + 1;
}
const cell = (x,y,count) => '<rect x="' + x + '" y="' + y + '" width="48" height="9" rx="3" fill="' + (count === 0 ? '#123A3D' : count === 1 ? '#0F766E' : count < 4 ? '#0D9488' : count < 7 ? '#14B8A6' : '#67E8F9') + '"/>';
let activitySvg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="150" viewBox="0 0 800 150"><rect width="800" height="150" rx="18" fill="#071F22" stroke="#17636A"/>' + text(24,30,15,"RECENT PUBLIC GITHUB ACTIVITY · LAST 12 WEEKS","#8ABDB7",600);
for (let i=0;i<84;i++) {
  const date = new Date(); date.setUTCHours(0,0,0,0); date.setUTCDate(date.getUTCDate() - (83-i));
  const key = date.toISOString().slice(0,10);
  const col = Math.floor(i/7);
  const row = i%7;
  activitySvg += cell(24 + col*62, 43 + row*12, activityCounts[key] || 0);
}
activitySvg += text(24,139,10,"Each column represents one week · Recent public events only; private activity is counted in the lifetime summary above.","#8ABDB7") + end;
const fs = await import("node:fs/promises");
await fs.writeFile("assets/public-activity.svg", activitySvg);
await fs.writeFile("assets/github-stats.svg", stats);
await fs.writeFile("assets/top-languages.svg", languageSvg);
await fs.writeFile("assets/activity-streak.svg", streakSvg);
