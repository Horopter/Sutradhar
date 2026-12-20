# masterbolt.school

Nuxt app for a small static redirect site:

- `/` shows a linktree-style home page
- `/eecs183` redirects to `https://www.youtube.com/watch?v=sCHpQP5LyxY`
- `/eecs203` redirects to `https://www.youtube.com/watch?v=Hoqmb7s1hgI`
- `npm run generate` builds uploadable static files in `.output/public`

## Setup

```bash
npm install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
npm run dev
```

## Production

Build the static website:

```bash
npm run generate
```

Create the upload zip:

```bash
cd .output/public
zip -r ../../hostinger-static.zip .
```

Preview the generated output locally:

```bash
npx serve .output/public
```

## Hostinger Deployment

1. Log in to hPanel and open `Websites -> Dashboard`.
2. Open `File Manager`, then go to `public_html`.
3. Upload `hostinger-static.zip` or the contents of `.output/public`.
4. If you uploaded the zip, right-click it and choose `Extract` into `public_html`.
5. Remove any default placeholder files such as `index.php` if they exist.
6. Open the domain in a browser and verify the home page loads.

### Optional: configure direct path redirects in hPanel

To make `/eecs183` and `/eecs203` behave as direct HTTP redirects in Hostinger:

1. In the same website dashboard, open `Redirects`.
2. Create a redirect for `/eecs183` to `https://www.youtube.com/watch?v=sCHpQP5LyxY`.
3. Create a redirect for `/eecs203` to `https://www.youtube.com/watch?v=Hoqmb7s1hgI`.

Without those dashboard redirects, the uploaded static pages still redirect in the browser using a prerendered HTML redirect page.
