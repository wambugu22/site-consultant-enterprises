function getRepoConfig() {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || 'main';
  if (!token || !repo) {
    throw new Error('GITHUB_TOKEN and GITHUB_REPO environment variables are required.');
  }
  return { token, repo, branch };
}

export function isGitHubConfigured() {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO);
}

async function ghRequest(path, options = {}) {
  const { token, repo } = getRepoConfig();
  const url = `https://api.github.com/repos/${repo}/contents/${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'site-consultant-enterprises-admin',
      ...(options.headers || {}),
    },
  });
  return res;
}

export async function getFile(filePath) {
  const { branch } = getRepoConfig();
  const res = await ghRequest(`${filePath}?ref=${encodeURIComponent(branch)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GitHub GET ${filePath} failed (${res.status}): ${err}`);
  }
  const data = await res.json();
  const content = Buffer.from(data.content || '', 'base64').toString('utf8');
  return { content, sha: data.sha };
}

export async function listDir(dirPath) {
  const { branch } = getRepoConfig();
  const res = await ghRequest(`${dirPath}?ref=${encodeURIComponent(branch)}`);
  if (res.status === 404) return [];
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GitHub LIST ${dirPath} failed (${res.status}): ${err}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function putFile(filePath, content, message, sha = undefined, isBase64 = false) {
  const { branch } = getRepoConfig();
  const body = {
    message,
    branch,
    content: isBase64 ? content : Buffer.from(content, 'utf8').toString('base64'),
  };
  if (sha) body.sha = sha;

  const res = await ghRequest(filePath, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GitHub PUT ${filePath} failed (${res.status}): ${err}`);
  }
  return res.json();
}

export async function deleteFile(filePath, message, sha) {
  const { branch } = getRepoConfig();
  const res = await ghRequest(filePath, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, branch, sha }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GitHub DELETE ${filePath} failed (${res.status}): ${err}`);
  }
  return res.json();
}
