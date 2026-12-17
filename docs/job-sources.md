# Live job sources

Elevate always searches the public Himalayas jobs API. When the two server-side variables below are configured, it also searches the official Adzuna India API concurrently and merges the results:

- `ADZUNA_APP_ID`
- `ADZUNA_APP_KEY`

Register an application through the Adzuna developer portal and set both values only on the Python API host (for example, Render). Never add them to HTML, browser JavaScript, Netlify variables exposed to the frontend, or commits.

Results retain their provider name and direct listing URL. Duplicate title/company/location combinations are collapsed. If one provider times out, is rate-limited, or fails, Elevate shows the other provider's results with a partial-results notice. A total provider failure remains separate from a valid search with no results.

No job board is scraped. The LinkedIn, Indeed, Naukri and Glassdoor controls remain direct user-initiated search links.
