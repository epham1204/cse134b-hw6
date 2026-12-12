// repo-activity.js
// A small Web Component that shows the latest commits of a public GitHub
// repository, so a visitor reading about a project can see how recently
// it was worked on and what changed.
//
// Usage:
//   <repo-activity repo="owner/name">
//     <a href="https://github.com/owner/name/commits">fallback link</a>
//   </repo-activity>

const COMMIT_COUNT = 5;

// Only accept "owner/name" made of the characters GitHub allows.
function isValidRepo(value) {
  return typeof value === 'string' && /^[\w.-]+\/[\w.-]+$/.test(value);
}

// Return the URL only if it is a valid https address, otherwise null.
function safeHttpsUrl(value) {
  if (typeof value !== 'string') {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch (error) {
    return null; // not a valid URL at all
  }
}

// Turn an ISO date string into a short readable date, or null if invalid.
function readableDate(value) {
  const date = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric'
  });
}

// Pull the fields we need out of one item of the API response.
// Returns null if the item does not look like a commit.
function readCommit(item) {
  const message = item?.commit?.message;
  const date = readableDate(item?.commit?.author?.date);
  if (typeof message !== 'string' || message.trim() === '' || date === null) {
    return null;
  }
  return {
    title: message.trim().split('\n')[0], // first line of the commit message
    date: date,
    url: safeHttpsUrl(item.html_url)      // optional
  };
}

class RepoActivity extends HTMLElement {
  // Attributes the browser should watch on <repo-activity>.
  static observedAttributes = ['compact'];

  constructor() {
    super();
    this.built = false;      // has the interface been created yet?
    this.loading = false;    // is a request in progress?
    this.hasCommits = false; // is there a commit list to show?
    this.statusMessage = ''; // status text before the compact note is added
  }

  // Runs when the element is added to the page.
  connectedCallback() {
    if (this.built) {
      return;
    }

    this.repo = this.getAttribute('repo');

    // Without a usable repo there is nothing to request. Leave the
    // fallback link from the HTML in place.
    if (!isValidRepo(this.repo)) {
      return;
    }

    // Keep the fallback link from the HTML and reuse it below the list.
    const fallbackLink = this.querySelector('a');
    this.replaceChildren();

    // Summary line (always visible)
    this.summaryEl = document.createElement('p');
    this.summaryEl.textContent = 'No activity loaded yet.';
    this.appendChild(this.summaryEl);

    // Commit list (hidden in compact mode)
    this.listEl = document.createElement('ol');
    this.appendChild(this.listEl);

    // Status message (announced politely by screen readers when it changes)
    this.statusEl = document.createElement('p');
    this.statusEl.setAttribute('role', 'status');
    this.appendChild(this.statusEl);

    // Internal control
    this.loadButton = document.createElement('button');
    this.loadButton.type = 'button';
    this.loadButton.textContent = 'Refresh';
    this.loadButton.addEventListener('click', () => {
      this.loadCommits();
    });
    this.appendChild(this.loadButton);

    // Link to the full history on GitHub
    if (fallbackLink) {
      const linkPara = document.createElement('p');
      linkPara.appendChild(fallbackLink);
      this.appendChild(linkPara);
    }

    this.built = true;
    this.applyCompact();
    this.loadCommits(); // show activity as soon as the page loads
  }

  // Runs whenever an observed attribute is added, removed, or changed.
  attributeChangedCallback(name) {
    // This can fire before connectedCallback if the attribute is in the HTML,
    // so only update once the interface exists.
    if (name === 'compact' && this.built) {
      this.applyCompact();
    }
  }

  // Request the latest commits from the API and update the interface.
  async loadCommits() {
    if (this.loading) {
      return; // ignore presses while a request is already pending
    }

    this.setLoading(true);
    this.setStatus('Loading recent activity…');

    try {
      const endpoint = 'https://api.github.com/repos/' + this.repo +
        '/commits?per_page=' + COMMIT_COUNT;
      const response = await fetch(endpoint, {
        headers: { Accept: 'application/vnd.github+json' }
      });

      // An HTTP error still returns a response. Explain the common ones.
      if (response.status === 403 || response.status === 429) {
        throw new Error('GitHub is limiting requests right now. Wait a few minutes and press Try again.');
      }
      if (response.status === 404) {
        throw new Error('This repository could not be found. It may be private.');
      }
      if (!response.ok) {
        throw new Error('GitHub answered with an error (status ' + response.status + '). Press Try again.');
      }

      const data = await response.json();

      // The response must be a list with at least one usable commit.
      if (!Array.isArray(data)) {
        throw new Error('GitHub sent an unexpected response. Press Try again.');
      }
      const commits = data.map(readCommit).filter((commit) => commit !== null);
      if (commits.length === 0) {
        throw new Error('No commits were found for this repository.');
      }

      this.showCommits(commits);
      this.loadButton.textContent = 'Refresh';
      this.setStatus('Showing the ' + commits.length + ' most recent commits.');
    } catch (error) {
      // Network failures, bad status codes, invalid JSON, and missing
      // fields all end up here. Any earlier list stays on screen.
      console.error('Could not load repository activity.', error);
      this.loadButton.textContent = 'Try again';
      // fetch() itself throws a TypeError when the network is down.
      const message = error instanceof TypeError
        ? 'Could not reach GitHub. Check your connection and press Try again.'
        : error.message;
      this.setStatus(message);
    } finally {
      // Restore the control after either outcome.
      this.setLoading(false);
    }
  }

  // Put checked commits into the interface. Remote text only goes in
  // through textContent, never innerHTML.
  showCommits(commits) {
    this.summaryEl.textContent = 'Last updated ' + commits[0].date + '.';

    this.listEl.replaceChildren();
    for (const commit of commits) {
      const item = document.createElement('li');

      // The commit title is a link when GitHub gave a safe URL.
      if (commit.url !== null) {
        const link = document.createElement('a');
        link.href = commit.url;
        link.textContent = commit.title;
        item.appendChild(link);
      } else {
        item.appendChild(document.createTextNode(commit.title));
      }

      item.appendChild(document.createTextNode(' — ' + commit.date));
      this.listEl.appendChild(item);
    }

    this.hasCommits = true;
    this.applyCompact();
  }

  // Mark the button as busy. aria-disabled is used instead of the disabled
  // attribute so keyboard focus stays on the button during the request;
  // the this.loading check in loadCommits() is what blocks extra presses.
  setLoading(isLoading) {
    this.loading = isLoading;
    if (isLoading) {
      this.loadButton.setAttribute('aria-disabled', 'true');
    } else {
      this.loadButton.removeAttribute('aria-disabled');
    }
  }

  // Show or hide the commit list based on the compact attribute.
  applyCompact() {
    const compact = this.hasAttribute('compact');
    this.listEl.hidden = compact || !this.hasCommits;
    this.renderStatus();
  }

  setStatus(message) {
    this.statusMessage = message;
    this.renderStatus();
  }

  renderStatus() {
    let text = this.statusMessage;
    if (this.hasAttribute('compact')) {
      text += ' (summary view)';
    }
    this.statusEl.textContent = text;
  }
}

customElements.define('repo-activity', RepoActivity);

// Page control: the external button that toggles the compact attribute
// and remembers the choice.
// Expects <button id="toggle-activity" hidden> and one <repo-activity> on the page.
const MODE_KEY = 'hw6-repo-activity-mode';
const DEFAULT_MODE = 'expanded';

const toggleButton = document.querySelector('#toggle-activity');
const activity = document.querySelector('repo-activity');

// Read the saved mode. Storage can be blocked, and the saved value could be
// anything, so fall back to the default unless it is a value we expect.
function readSavedMode() {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    return saved === 'compact' || saved === 'expanded' ? saved : DEFAULT_MODE;
  } catch (error) {
    return DEFAULT_MODE;
  }
}

// Save the mode. If storage is blocked the choice still applies on this page.
function saveMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch (error) {
    console.log('Repo activity mode could not be saved:', error);
  }
}

// One path for both the restored choice and the button: set or remove the
// observed attribute (the component reacts in attributeChangedCallback),
// then keep the button label in step.
function applyMode(mode) {
  const compact = mode === 'compact';
  activity.toggleAttribute('compact', compact);
  toggleButton.textContent = compact ? 'Show commit list' : 'Hide commit list';
}

if (toggleButton && activity) {
  // Restore the saved choice when the page loads.
  applyMode(readSavedMode());

  toggleButton.addEventListener('click', () => {
    const mode = activity.hasAttribute('compact') ? 'expanded' : 'compact';
    applyMode(mode); // apply immediately
    saveMode(mode);  // then save
  });

  // Reveal the button now that it works (it stays hidden without JavaScript).
  toggleButton.hidden = false;
}
