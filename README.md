# CSE 134B HW6 — Portfolio

## Deployed pages
1. Homepage: https://illustrious-taffy-8b39ce.netlify.app/
2. Collection index (Projects): https://illustrious-taffy-8b39ce.netlify.app/projects/
3. Collection detail page: https://illustrious-taffy-8b39ce.netlify.app/projects/fact-viewer/
4. Web Component page: https://illustrious-taffy-8b39ce.netlify.app/projects/portfolio-site/

## Build instructions
Requires Node.js 18 or newer (built with Node v22.20.0).

Install dependencies:

    npm ci

Build the site into `_site/`:

    npx @11ty/eleventy

Preview the built site on a local server at http://localhost:8080:

    npx @11ty/eleventy --serve

## Rebuild checks
- **Shared layout**: edit `_includes/footer.njk`, rebuild, and the change appears on every page.
- **Collection**: add an entry to `_data/projects.json`, rebuild, and it appears on the Projects index and gets its own page at `/projects/<slug>/`.

# Portfolio Walkthrough

## Question 1 — Visitor Task and Design Decisions
1. The site is for recruiters. The task is checking on my project experience and my upkeep of pre-existing projects.
2. The visitor would use the nav bar to go to projects and then the read more button to learn more about the project.
3. I placed the Web Component on each project viewers to show the most recent commits to show that I am actively upkeeping my projects or to show how I structure my commits to upkeep and maintain.
4. **For Layout**: _includes/base.njk, nav.njk, footer.njk. **For Content**: the root .html pages and _data/projects.json. **For Component**: repo-activity.js, repo-activity.css
5. At build, Eleventy turns project.njk and the JSON into one HTML file per project in _site/projects/. In the browser, the component fetches commits from GitHub's API and updates the box without a reload

## Question 2 — Testing and Failure Recovery
1. **Request succeeded**: On the Personal Portfolio Site project page, the box under "Recent activity on GitHub" showed "Last updated" with the date of my newest commit, a numbered list of my 5 most recent commits with each title linking to GitHub, and the status message "Showing the 5 most recent commits."
2. **Request blocked**: I set the network to Offline in dev tools and pressed Refresh. The status changed to "Could not reach GitHub. Check your connection and press Try again." and the button label changed from "Refresh" to "Try again". The commit list from before stayed on the page instead of disappearing.
3. **Unblocked and retried**: I turned the network back on and pressed Try again. The commits loaded again, the status went back to "Showing the 5 most recent commits." and the button went back to "Refresh". I did not have to reload the page.
4. **JavaScript disabled**: The nav, the footer, and all of the project content (overview, challenges, what I learned, links) were still readable and the links still worked. The "Recent activity on GitHub" heading and description were still there, and the box showed a plain link, "View the full commit history on GitHub", instead of the commit list. The "Hide commit list" button did not appear.
5. **Code that handles these cases**: In repo-activity.js, lines 148-156 check the HTTP status and throw an error for 403/429, 404, and any other bad status. The catch block on lines 172-182 changes the button to "Try again" and sets the status message, and line 178 checks for a TypeError to tell a network failure apart from an HTTP error. For no JavaScript, the fallback link is written in project.njk on line 48 inside the repo-activity tag, and the toggle button has the hidden attribute in the markup and is only shown by line 299 of repo-activity.js when the script runs.

## Question 3 — Technical Explanation (Option B: Fetch and Error Handling)
1. **Why fetch() does not go to catch on a 404**: fetch() only rejects its promise when the request itself fails, like when there is no network connection. A 404 means the server was reached and sent back a response, so fetch() counts that as a success and the promise resolves. The catch block does not run by itself for a 404.
2. **Where my component checks for an HTTP error**: In repo-activity.js, after the fetch on line 143, the component checks the response before using it. Line 148 checks for 403 or 429 (GitHub rate limiting), line 151 checks for 404, and line 154 uses !response.ok to cover any other error status. Each check throws its own Error, and that thrown error is what sends the code to the catch block on line 172.
3. **What the visitor would see**: For a 404, the status message says "This repository could not be found. It may be private." and the button changes to "Try again". For rate limiting it says "GitHub is limiting requests right now. Wait a few minutes and press Try again." If commits were already loaded, they stay on the page.
4. **Network failure vs HTTP error**: When the network is down, fetch() throws a TypeError on its own. Line 178 checks for that and shows "Could not reach GitHub. Check your connection and press Try again." so the visitor gets a different message for each kind of failure.

## Question 4 — Respond to a Changed Requirement (Option A: The API Is Frequently Unavailable)
1. **Design decision**: I would save the last successful result so the visitor still sees recent commits when a request fails. The saved data would be labeled with the date it was fetched, so it is clear that it may not be current.
2. **Technical approach**: When a request succeeds, the component would save the commits and the current time in localStorage, using the repo name as part of the key. When a request fails, the component would look for saved data for that repo. If it finds some, it shows those commits with a message like "Could not reach GitHub. Showing saved data from Dec 11." and keeps the Try again button. If there is no saved data, it shows the error message like it does now.
3. **Files I would change**: repo-activity.js, in loadCommits() to save on success and read the saved copy in the catch block, and in showCommits() to accept a flag for saved data. repo-activity.css would get a style for the saved-data message so it stands out.
4. **What changes for the visitor**: A returning visitor sees commits even when GitHub is down or rate limiting, instead of only an error. The label tells them whether the data is live or saved.
5. **Tradeoff**: Saved data can be out of date, and it only helps visitors who have loaded the page successfully before. A first-time visitor during an outage still gets the error. Saved commit text also has to be checked again when it is read back, the same way the API response is checked.
6. **How I would test it**: Load the page online so the data is saved, switch to Offline in dev tools, and reload. The saved commits and the "saved data" label should appear. Then go back online and press Try again to confirm the live data replaces it and the label goes away. Last, clear localStorage while offline and confirm the normal error message still shows.

## Question 5 — Evaluate an AI Code Review
![AI code review response, part 1](readme_images/image.png)
![AI code review response, part 2](readme_images/image2.png)
![AI code review response, part 3](readme_images/image3.png)
![AI code review response, part 4](readme_images/image4.png)
![AI code review response, part 5](readme_images/image5.png)

1. **What the AI recommended**: It reviewed the head of _includes/base.njk. It said the conditional loading of feature assets is already maintainable, and it recommended grouping each feature's stylesheet and script inside one if block instead of separate ones. My code supports this: factViewer is checked on lines 9 and 13 and repoActivity is checked on lines 10 and 14, so adding a new component means editing two places and it would be easy to forget one. One part of its reasoning is contradicted by my code. It said the pattern avoids loading assets for features that are not used, but project.njk sets repoActivity: true for every project page, and the component is only added when the entry has a repo field in _data/projects.json. Only the portfolio entry has one, so the other two project pages load repo-activity.css and repo-activity.js without using them.
2. **My decision**: I would revise the suggestion. I would group the CSS and JS for each feature into one block like it suggested, but I would also change the repoActivity flag in project.njk so it is only true when the project has a repo, which the AI could not see from the excerpt. The tradeoff it gave, duplication when features share assets, does not apply because none of my features share a file. The real tradeoff is that stylesheets and scripts would be mixed together in the head instead of all the styles coming first. Before making the change I would rebuild and view the page source of four pages: the homepage should load neither component, experiments.html should load fact-viewer.css and fact-viewer.js, /projects/portfolio-site.html should load the repo-activity files, and form-with-js.html should load form.js. Then I would check in the browser that the fact viewer still loads a fact, the commit list still loads, and the contact form validation still works.