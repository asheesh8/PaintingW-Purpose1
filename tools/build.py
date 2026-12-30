"""Builds the static pages for Demo 1.

Minimal and photo-led: four hero photographs carry the whole site (Sigma Phi,
the McKenzie House, the library, the porch), with type and white space
doing the rest. Run from the repo root:  python3 tools/build.py

Page copy lives in this file; project facts live in tools/projects.json and
before/after pairs in tools/transformations.json.

Hero video: drop a clip into assets/hero/ as <name>.mp4 (16:9) and/or
<name>-tall.mp4 (9:16), where <name> is sigma, victorian, library or porch,
then rerun this script. Until a clip exists the still is shown.
"""
import html
import json
import os
import re

P = json.load(open('tools/projects.json', encoding='utf-8'))
TF = json.load(open('tools/transformations.json', encoding='utf-8'))

PHONE, TEL, EMAIL = '802-724-6837', '+18027246837', 'office@pwpvt.com'
ADDRESS = '133 Elm Street, Office B, Winooski, Vermont'
AREA = 'Vermont, eastern New York and western New Hampshire'
HOURS = [('Monday', '7:30 to 4:00'), ('Tuesday to Friday', '8:00 to 4:00'), ('Saturday and Sunday', 'Closed')]
IG, FB = 'https://www.instagram.com/paintingwithpurposevt/', 'https://www.facebook.com/PaintingWithPurposeVT'
# still to come from the client; each link appears once its URL is filled in
LINKEDIN, FPF, INDEED = '', '', ''
SOCIALS = [(n, u) for n, u in (('Instagram', IG), ('Facebook', FB), ('LinkedIn', LINKEDIN), ('Front Porch Forum', FPF)) if u]

MENU = [('index.html', 'Home'), ('work.html', 'Work'), ('services.html', 'Services'),
        ('about.html', 'About'), ('purpose.html', 'Purpose'), ('careers.html', 'Careers'), ('contact.html', 'Contact')]
# projects that once had a page of their own (they get a redirect stub); newer ones only need COLLAGE and LEAD
ORDER = ['project-sigma-phi-house.html', 'project-queen-anne-victorian.html', 'project-library.html',
         'project-built-ins-and-porch.html', 'project-lake-cottage.html', 'project-red-shingle-colonial.html',
         'project-dealership.html']
# the one frame that leads each project story
LEAD = {'project-sigma-phi-house.html': 'assets/hero/sigma-wide.jpg', 'project-queen-anne-victorian.html': 'assets/hero/victorian-wide.jpg',
        'project-library.html': 'assets/hero/library-wide.jpg', 'project-built-ins-and-porch.html': 'assets/img/pwp-1094.jpg',
        'project-lake-cottage.html': 'assets/img/pwp-0701.jpg', 'project-red-shingle-colonial.html': 'assets/img/pwp-0631.jpg',
        'project-dealership.html': 'assets/img/pwp-1337.jpg', 'project-navy-recruiting-office.html': 'assets/img/pwp-navy-office-lounge.jpg',
        'project-residential-interior.html': 'assets/img/pwp-cc-interior-living.jpg', 'project-kitchen-and-staircase.html': 'assets/img/pwp-cc-kitchen-full.jpg'}
MORE = {'project-sigma-phi-house.html': 'assets/img/pwp-0179-door.jpg', 'project-queen-anne-victorian.html': 'assets/img/pwp-0058-gable.jpg',
        'project-library.html': 'assets/img/pwp-0856.jpg', 'project-built-ins-and-porch.html': 'assets/img/pwp-1094-shelves.jpg',
        'project-lake-cottage.html': 'assets/img/pwp-0686.jpg', 'project-red-shingle-colonial.html': 'assets/img/pwp-0631-windows.jpg',
        'project-dealership.html': 'assets/img/pwp-1335.jpg'}
POS = {'assets/img/pwp-0701.jpg': '40% 60%', 'assets/img/pwp-1337.jpg': '50% 40%', 'assets/img/pwp-1094.jpg': '50% 40%'}


def plain(s):
    return html.unescape(s)


def cur(h, current):
    return ' aria-current="page"' if h == current else ''


def img(src, alt, sizes='100vw', eager=False, cls='', pos=True):
    md = src.replace('.jpg', '-md.jpg')
    srcset = f' srcset="{md} 1100w, {src} 2400w" sizes="{sizes}"' if os.path.exists(md) else ''
    pos = f' style="object-position:{POS[src]}"' if pos and src in POS else ''
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    c = f' class="{cls}"' if cls else ''
    return f'<img{c} src="{src}"{srcset} alt="{alt}" {load} decoding="async"{pos}>'


WC = {'mountains': (364, 286), 'church': (429, 222), 'leaves': (231, 220), 'brush': (133, 207), 'can': (183, 208), 'ladder': (158, 222)}


def wc(name):
    """A small Vermont watercolour, used sparingly as an accent on cream (never over photos)."""
    w, h = WC[name]
    return f'<img class="wc wc-{name}" src="assets/wc/{name}.webp" alt="" aria-hidden="true" width="{w}" height="{h}" loading="lazy" decoding="async">'


PORCH_PHOTO = 'assets/hero/porch-tall-retouched.jpg'
PORCH_ALT = 'A freshly painted covered porch at a Charlotte residence'


def hero_media(name, alt, eager=False, tall_only=False, clip=True):
    """One of the four hero photographs: a wide still with a tall crop for phones, plus its silent clip when it exists
    (Sigma on Home, Victorian and Library in their gallery stories; the retouched porch stays still)."""
    wide, tall = f'assets/hero/{name}-wide.jpg', f'assets/hero/{name}-tall.jpg'
    if name == 'porch':
        tall = PORCH_PHOTO
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    if tall_only or not os.path.exists(wide):
        pic = f'<img src="{tall}" alt="{alt}" {load} decoding="async">'
    else:
        pic = (f'<picture><source media="(max-aspect-ratio: 4/5)" srcset="{tall}">'
               f'<img src="{wide}" alt="{alt}" {load} decoding="async"></picture>')
    kinds = (('', f'assets/hero/{name}.mp4'), ('-sm', f'assets/hero/{name}-720.mp4'), ('-tall', f'assets/hero/{name}-tall.mp4'))
    vids = [(k, v) for k, v in kinds if clip and os.path.exists(v)]
    if vids:
        attrs = ' '.join(f'data-src{k}="{v}"' for k, v in vids)
        pic += f'<video class="clip" muted playsinline preload="{"auto" if eager else "none"}" aria-hidden="true" {attrs}></video>'
    return pic


SITE = 'https://www.pwpvt.com'

# The estimate form posts to the ArkiTech client portal: it saves the lead, texts the PWP team and adds the customer to JobTread.
# The portal only accepts posts from the origins listed for this client (this site's domains and localhost).
PORTAL_LEAD_URL = 'https://bnmntlqjoiqrskjkfzsv.supabase.co/functions/v1/portal-lead'
PORTAL_ORG = 'painting-with-purpose'

# Google Tag Manager container (Gabe's Google Ads campaign, Dec 2026). The Google Ads conversion tags, call tracking
# and any Google Analytics tag are set up inside Tag Manager, not here. Leave GTM_ID empty and no container is added.
# site.js pushes these dataLayer events, which Tag Manager triggers can listen for (Custom Event trigger, same name):
#   generate_lead  the estimate form was sent and the site showed its thank-you message
#   click_to_call  a tel: link was tapped        email_click  a mailto: link was tapped
GTM_ID = 'GTM-NH46993K'

# Google Analytics 4 sent straight from the page (gtag.js), for the monthly report in the ArkiTech portal.
# Leave GA_ID empty when Analytics is set up inside Tag Manager instead, or every visit is counted twice.
GA_ID = ''


def gtm_head():
    if not GTM_ID:
        return ''
    return ("<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});"
            "var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;"
            "j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})"
            f"(window,document,'script','dataLayer','{GTM_ID}');</script>\n")


def gtm_body():
    if not GTM_ID:
        return ''
    return (f'<noscript><iframe src="https://www.googletagmanager.com/ns.html?id={GTM_ID}" '
            'height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>\n')


def ga_tag():
    if not GA_ID:
        return ''
    return (f'<script async src="https://www.googletagmanager.com/gtag/js?id={GA_ID}"></script>\n'
            '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}'
            f"gtag('js',new Date());gtag('config','{GA_ID}');</script>\n")


# ContractorsRanked badge (Gabe, Nov 10): #1 for painters in Chittenden County, links to their listing
RANKED = ('<a class="ftr-ranked" href="https://www.contractorsranked.com/painters/essex-junction-vt" target="_blank" rel="noopener">'
          '<img src="https://www.contractorsranked.com/badges/contractors-ranked-listed.svg" alt="Listed on ContractorsRanked" width="240" height="80" loading="lazy"></a>')


# Clean addresses (Dec 2026): Vercel serves about.html at /about (cleanUrls in vercel.json) and redirects
# /about.html to /about, so every internal link points straight at the clean address and never causes a redirect.
PAGE_LINK = re.compile(r'href="([a-z0-9-]+)\.html(?=[#?"])')


def clean_path(fn):
    name = fn.removesuffix('.html')
    return '' if name == 'index' else name


def clean_links(doc):
    return PAGE_LINK.sub(lambda m: 'href="/' + clean_path(m.group(1) + '.html'), doc)


def page(fn, title, desc, body, current=None, og='assets/og.jpg', over=False):
    og_details = ''
    if og == PORCH_PHOTO:
        og_details = (f'<meta property="og:image:alt" content="{PORCH_ALT}">\n'
                      '<meta property="og:image:type" content="image/jpeg">\n'
                      '<meta property="og:image:width" content="1080">\n'
                      '<meta property="og:image:height" content="1920">\n')
    menu = ''.join(f'<li><a href="{h}"{cur(h, current)}>{html.escape(t)}</a></li>' for h, t in MENU)
    doc = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
{gtm_head()}<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#FAF8F4">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{SITE}/{og}">
{og_details}<meta property="og:url" content="{SITE}/{clean_path(fn)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Painting With Purpose">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{SITE}/{clean_path(fn)}">
<link rel="icon" href="assets/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap">
<link rel="stylesheet" href="assets/css/site.css">
{ga_tag()}</head>
<body{' class="over"' if over else ''}>
{gtm_body()}<a class="skip" href="#main">Skip to content</a>
<header class="hdr">
  <a class="logo" href="index.html" aria-label="Painting With Purpose, home"><img class="logo-n" src="assets/logo-navy-180.png" srcset="assets/logo-navy-360.png 2x" alt="Painting With Purpose" width="180" height="116"><img class="logo-w" src="assets/logo-white-180.png" srcset="assets/logo-white-360.png 2x" alt="" width="180" height="116"></a>
  <nav class="hdr-r" aria-label="Primary"><a class="hide-s" href="work.html"{cur("work.html", current)}>Work</a><a href="contact.html"{cur("contact.html", current)}>Contact</a><button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu">Menu</button></nav>
</header>
<div class="menu" id="menu" hidden>
  <ul class="menu-l">{menu}</ul>
  <div class="menu-r"><p>Born in Vermont. Serving {AREA}.</p><p><a href="tel:{TEL}">802-PAINTER · {PHONE}</a><br><a href="mailto:{EMAIL}">{EMAIL}</a></p><p>{" · ".join(f'<a href="{u}" target="_blank" rel="noopener">{n}</a>' for n, u in SOCIALS)}</p></div>
</div>
<main id="main">
{body}
</main>
<footer class="ftr">
  <div class="ftr-brand"><a class="ftr-logo" href="index.html"><img src="assets/logo-navy-360.png" alt="Painting With Purpose" width="360" height="232" loading="lazy"></a><p>A painting company born in Vermont, for Vermonters.</p><p class="mute">Serving {AREA}.</p>{wc("mountains")}{RANKED}</div>
  <ul class="ftr-links"><li><a href="tel:{TEL}">802-PAINTER</a></li><li><a href="mailto:{EMAIL}">{EMAIL}</a></li><li class="mute">{ADDRESS}</li>{"".join(f'<li class="mute">{d} · {h}</li>' for d, h in HOURS)}</ul>
  <ul class="ftr-links"><li><a href="work.html">Work</a></li><li><a href="services.html">Services</a></li><li><a href="about.html">About</a></li><li><a href="purpose.html">Purpose</a></li><li><a href="careers.html">Careers</a></li><li><a href="contact.html">Contact</a></li></ul>
  <ul class="ftr-social" aria-label="Follow us">{"".join(f'<li><a href="{u}" target="_blank" rel="noopener">{n}</a></li>' for n, u in SOCIALS)}</ul>
  <p class="ftr-bot"><span>© 2026 Painting With Purpose LLC</span><span>Painting to make a difference.</span><span>Site by <a href="https://arkitech-sol.com/">ArkiTech Solutions</a></span></p>
</footer>
<script src="assets/js/site.js"></script>
</body>
</html>
'''
    open(fn, 'w', encoding='utf-8').write(clean_links(doc))


# ---------------------------------------------------------------- home
CTA = 'Request your free consultation today'

# what each kind of job includes, from the client's own checklists
COMMERCIAL_LIST = ['Material and equipment procurement', 'RRP lead-safe practices and documentation', 'Ground, driveway and roof protection',
                   'Rot repair', 'Epoxy repair', 'Carpentry improvements', 'Scraping', 'Sanding', 'Encapsulation', 'Oil priming',
                   'Standard priming', 'Dusting', 'Caulking', 'Wood filling', 'Moisture content testing', 'Masking', 'Spot priming',
                   'Glazing', 'Liquid masking', 'Demasking', 'Staining', 'Painting', 'Pressure washing', 'Window washing', 'Soft washing',
                   'Containment building', 'Touch-up painting', 'Block filling', 'Job site organization and cleanup']
RESIDENTIAL_LIST = ['Material and equipment procurement', 'Floor protection', 'Furniture moving and protection', 'Popcorn ceiling removal',
                    'Popcorn ceiling texture application', 'Drywall repair', 'Plaster repair', 'Spackle patching', 'Hand sanding',
                    'Festool HEPA vacuum sanding', 'Pole sanding', 'Drywall sanding, walls and ceilings', 'Dusting', 'Caulking', 'Caulk removal',
                    'Masking', 'Oil priming', 'Standard priming', 'Shellac priming', 'Painting', 'Spray painting', 'Cabinet refinishing',
                    'Lime washing', 'Staining', 'Clear coating', 'Demasking', 'Containment building', 'Job site organization and cleanup']


def checklist(items):
    return ''.join(f'<li>{html.escape(t)}</li>' for t in items)


# the home "Inside and out" section: two job photos (hover for a closer look), then each scope grouped by stage
INTERIOR_SCOPE = [('Protection & setup', ['Material and equipment procurement', 'Floor protection', 'Furniture moving and protection', 'Masking', 'Containment building']),
                  ('Repairs & surface prep', ['Popcorn ceiling removal', 'Popcorn ceiling texture application', 'Drywall repair', 'Plaster repair', 'Spackle patching',
                                              'Hand sanding', 'Festool HEPA vacuum sanding', 'Pole sanding', 'Drywall sanding, walls and ceilings', 'Dusting', 'Caulking', 'Caulk removal']),
                  ('Paint, stain & specialty finishes', ['Oil priming', 'Standard priming', 'Shellac priming', 'Painting', 'Spray painting', 'Cabinet refinishing',
                                                         'Lime washing', 'Staining', 'Clear coating']),
                  ('Finishing touches', ['Demasking', 'Job site organization and cleanup'])]
EXTERIOR_SCOPE = [('Protection & setup', ['Material and equipment procurement', 'RRP lead-safe practices and documentation', 'Ground, driveway and roof protection',
                                          'Masking', 'Liquid masking', 'Containment building']),
                  ('Repairs & surface prep', ['Rot repair', 'Epoxy repair', 'Carpentry improvements', 'Scraping', 'Sanding', 'Dusting', 'Caulking', 'Wood filling',
                                              'Moisture content testing', 'Glazing', 'Painting', 'Pressure washing', 'Window washing', 'Soft washing', 'Block filling']),
                  ('Primers & finishes', ['Encapsulation', 'Oil priming', 'Standard priming', 'Spot priming', 'Demasking', 'Staining']),
                  ('Finishing touches', ['Touch-up painting', 'Job site organization and cleanup'])]
# (project, eyebrow, heading, image, alt, hover hint, link text, magnifier)
PAINTING_PHOTOS = [('project-library.html', '01 · Ilsley Public Library', 'Interior', 'assets/img/pwp-0856.jpg',
                    'Bright white walls and timber shelving in the Ilsley Public Library stacks', 'Hover to see the finish up close.', 'See the Ilsley Public Library project', True),
                   ('project-dealership.html', '02 · Dealership', 'Exterior', 'assets/img/pwp-1335.jpg',
                    'An auto dealership entrance under a freshly painted red and white canopy', 'Hover to see the finish up close.', 'See the dealership project', True)]
PAINTING_CARDS = [('Interior services', 'Fresh paint for walls and ceilings, refinished cabinets and built-ins, and stained woodwork. We protect floors and furniture and repair drywall and plaster before painting as needed.', INTERIOR_SCOPE),
                  ('Exterior services', 'Painting and staining for homes and commercial buildings. We wash and prep the surfaces and address rot and damaged wood as needed before applying the finish.', EXTERIOR_SCOPE)]


def project_link(fn):
    return f'work.html#job-{fn.removesuffix(".html")}'


def painting_photo(fn, eyebrow, h, src, alt, hint, link, lens):
    hint = f'\n        <p class="painting-invite">{hint}</p>' if hint else ''
    return f'''    <div class="painting-photo" data-dark{" data-detail-lens" if lens else ""}>
      {img(src, alt, sizes='(max-width: 760px) 100vw, 73vw', pos=False)}
      <div class="painting-photo-title">
        <p class="eyebrow">{eyebrow}</p>
        <h3>{h}</h3>{hint}
        <a class="painting-project-link" href="{project_link(fn)}">{link} <span aria-hidden="true">↗</span></a>
      </div>
    </div>'''


def painting_card(h, t, scope):
    groups = ''.join(f'''
          <div>
            <dt>{g}</dt>
            <dd>{" · ".join(items)}</dd>
          </div>''' for g, items in scope)
    return f'''    <article class="home-painting-card">
      <h3>{h}</h3>
      <p>{t}</p>
      <div class="painting-scope">
        <p class="eyebrow">Full scope · {sum(len(i) for _, i in scope)} services</p>
        <dl>{groups}
        </dl>
      </div>
    </article>'''


home_painting = f'''<section class="home-painting" aria-labelledby="home-painting-title">
  <p class="eyebrow">Painting &amp; staining</p>
  <h2 id="home-painting-title">Inside and out.</h2>
  <div class="home-painting-grid">
{chr(10).join(painting_photo(*x) for x in PAINTING_PHOTOS)}
  </div>
  <div class="home-painting-services">
{chr(10).join(painting_card(*x) for x in PAINTING_CARDS)}
  </div>
</section>'''


EXPERIENCE = [('Exceptional quality', 'We always inspect our work to ensure our standards and your standards are aligned and met.'),
              ('Trust and respect', 'We treat you and your home with respect and care, as if it were our own. We show up on time and keep our promise to work safely, with precision and quality, every day and with a great attitude.'),
              ('Zero cleanup stress', 'No dust, no tools and no mess. We clean up every day that we’re on the job to ensure your safety and ease of living.'),
              ('Effective communication', 'We are with you every step of the way. We listen to your needs and make sure any change to the project is communicated with you directly, first.')]

# Google review ratings and excerpts reproduced by the matched HomeAdvisor business profile.
REVIEW_SOURCE = 'https://www.homeadvisor.com/rated.paintingwithpurpose.155889915.html'
REVIEWS = [('Zach is always easy to work with and responsive.', 'Tommy H.', 5),
           ('They did an excellent job at a reasonable price.', 'Deborah L.', 5),
           ('…met our very specific, tight timeline…', 'Davis S.', 5)]


def review_card(quote, name, rating=None):
    stars = ''
    if isinstance(rating, int) and 1 <= rating <= 5:
        star = '<img src="assets/review-star.svg" alt="" width="20" height="20" aria-hidden="true">'
        stars = f'<div class="review-stars" role="img" aria-label="{rating} out of 5 stars">{star * rating}</div>'
    return (f'<li>{stars}<blockquote>“{html.escape(quote)}”</blockquote>'
            f'<p><span>{html.escape(name)}</span><span class="mute">November 2026 · <a href="{REVIEW_SOURCE}" target="_blank" rel="noopener">Google review via HomeAdvisor <span aria-hidden="true">↗</span></a></span></p></li>')


CERTS = [('Training &amp; credentials', ['EPA RRP Certified Firm', 'OSHA 10 compliant', 'Registered Vermont contractor', 'Respirator fit testing',
                        'Google certified']),
         ('Insurance &amp; business standing', ['Fully insured', 'In good standing with the Vermont Secretary of State',
                                           'D-U-N-S Number (Dun &amp; Bradstreet)', 'Current EMR rating: 0.86',
                                           '100% commercial contractor pre-qualification record']),
         ('Awards &amp; recognition', ['Meyers Cup grand prize champions, 2024', 'UVM business pitch competition grand prize winners, 2023',
                         'Catamount Innovation Fund selection, 2022–2023'])]


def where(fn, place, note):
    """Small caption on each home photo: which job it is and where."""
    return f'<a class="where" href="{project_link(fn)}"><span class="where-t">{P[fn]["title"]}</span><span class="where-l">{place} · {note}</span></a>'


page('index.html', 'Painting With Purpose · A painting company born in Vermont, for Vermonters',
     f'Residential and commercial painting, staining, sheetrock and IRC compliance inspections across {AREA}.',
     f'''<section class="h1-screen" data-dark>
  <div class="h1-media">
    <picture><source media="(max-aspect-ratio: 4/5)" srcset="assets/hero/hero-poster-tall.jpg"><img src="assets/hero/hero-poster.jpg" alt="" fetchpriority="high" decoding="async"></picture>
    <video class="hero-loop" muted loop playsinline preload="auto" aria-hidden="true" data-src="assets/hero/hero-loop-1080.mp4" data-src-sm="assets/hero/hero-loop-720.mp4" data-src-tall="assets/hero/hero-loop-tall.mp4"></video>
  </div>
  <div class="h1-logo">
    <a class="h1-rank" href="https://www.contractorsranked.com/painters/essex-junction-vt" target="_blank" rel="noopener">Ranked #1 for painters in Chittenden County</a>
    <div class="h1-logo-img"><img src="assets/logo-hero.webp" srcset="assets/logo-hero-800.webp 800w, assets/logo-hero.webp 1600w" sizes="min(72vw, 720px)" alt="Painting With Purpose, residential and commercial services" width="1600" height="1039" fetchpriority="high"></div>
  </div>
  <span class="h1-cue" aria-hidden="true"></span>
</section>

<section class="intro">
  <h1>A painting company born in Vermont, for Vermonters.</h1>
  <div class="intro-txt">
    <p class="lede">Painting With Purpose is a professional painting and staining company serving the entire state of Vermont, eastern New York and western New Hampshire. We are award-winning for our precise work and our commitment to enriching Vermont communities through charitable causes that matter to Vermonters.</p>
  </div>
  {wc('leaves')}
</section>

<section class="proof-band" aria-labelledby="proof-title">
  <div class="proof-head">
    <h2 id="proof-title">Credentials at a glance</h2>
    <a class="proof-more" href="#credentials">See all credentials <span aria-hidden="true">↓</span></a>
  </div>
  <ul class="proof-items">
    <li><a href="https://www.bbb.org/us/vt/winooski/profile/residential-painter/painting-with-purpose-llc-0021-570442#sealclick" target="_blank" rel="noopener nofollow" aria-label="Verify BBB accreditation (opens in a new tab)">
      <span class="proof-mark"><img src="https://seal-boston.bbb.org/seals/blue-seal-200-42-bbb-570442.png" alt="" width="200" height="42" loading="lazy"></span>
      <strong>BBB accredited</strong><span class="proof-small">View business profile <span aria-hidden="true">↗</span></span>
    </a></li>
    <li><a href="https://www.contractorsranked.com/painters/essex-junction-vt" target="_blank" rel="noopener" aria-label="View ContractorsRanked listing (opens in a new tab)">
      <span class="proof-mark"><img src="https://www.contractorsranked.com/badges/contractors-ranked-listed.svg" alt="" width="240" height="80" loading="lazy"></span>
      <strong>Ranked #1 locally</strong><span class="proof-small">Chittenden County painters <span aria-hidden="true">↗</span></span>
    </a></li>
    <li><div>
      <span class="proof-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 15.5 5.8 21l3.3-1 1.8 1.8 1.3-4.2m3.8-2.1L18.2 21l-3.3-1-1.8 1.8-1.3-4.2"/><circle cx="12" cy="10" r="6.5"/><path d="m9.3 10 1.8 1.8 3.5-3.5"/></svg></span>
      <strong>EPA RRP Certified Firm</strong><span class="proof-small">Lead-safe renovation</span>
    </div></li>
    <li><div>
      <span class="proof-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-3.8 7-9.6V6.3l-7-3.1-7 3.1v5.1C5 17.2 12 21 12 21Z"/><path d="m9.1 11.8 2 2 4-4"/></svg></span>
      <strong>Fully insured</strong><span class="proof-small">Registered Vermont contractor</span>
    </div></li>
  </ul>
</section>

{home_painting}

<section class="reveal" data-dark>
  <div class="reveal-pin">
    <figure class="reveal-fig">{hero_media('victorian', 'McKenzie House with layered white porches', clip=False)}</figure>
    <div class="reveal-beat">{where('project-queen-anne-victorian.html', 'Burlington, Vermont', 'Commercial exterior')}</div>
  </div>
</section>

<section class="inside">
  <div class="inside-media" data-dark>{hero_media('library', 'A library atrium with timber ceilings, a stone wall and glass doors onto fall trees', clip=False)}<div class="inside-beat">{where('project-library.html', 'Middlebury, Vermont', 'Full interior and exterior')}</div></div>
  <div class="inside-items">
    <p class="eyebrow">What we do</p>
    <ul class="inside-list">
      <li><h2>Painting</h2><p>Homes and commercial buildings, inside and out.</p></li>
      <li><h2>Staining</h2><p>Decks, porches and verandas.</p></li>
      <li><h2>Sheetrock</h2><p>Hanging, taping and repairs.</p></li>
      <li><h2>Inspections</h2><p>IRC compliance, from an EPA RRP certified firm.</p></li>
    </ul>
    <p><a class="tlink" href="services.html">All services</a></p>
  </div>
</section>

<section class="why">
  <h2>Why choose Painting With Purpose?</h2>
  <div class="why-txt">
    <p class="big">Finding an available painting company that lives up to your high quality standards can be difficult.</p>
    <p>You want experienced painters, budget-friendly pricing and top quality results. Painting With Purpose is here to fill all of your needs.</p>
    <p>Everybody on our planet seeks a purpose. Here at Painting With Purpose, there’s purpose behind every brush stroke. We design intentional scopes of work and perform every task, from beginning to end, at the highest level.</p>
    <p>1% of your base contract value goes towards the charity of your choosing after a successful closing. Painting With Purpose believes in enriching the community it has sprouted and grown from. We pledge to stick to our Vermont roots, where people help people.</p>
    <p class="why-end">Be a part of continued mission success by hiring the <em class="it">painters with a purpose</em>.</p>
  </div>
</section>

<section class="certs" id="credentials" aria-labelledby="credentials-title" tabindex="-1">
  <div class="certs-head"><p class="eyebrow">Certifications &amp; accreditations</p><h2 id="credentials-title">Professional credentials.</h2></div>
  <div class="certs-grid">{"".join(f'<div><h3>{h}</h3><ul>{"".join(f"<li>{c}</li>" for c in cs)}</ul></div>' for h, cs in CERTS)}</div>
</section>

<section class="exp">
  <p class="eyebrow">The PWP experience</p>
  <ol>{"".join(f'<li><h3>{h}</h3><p>{t}</p></li>' for h, t in EXPERIENCE)}</ol>
</section>

<section class="reviews">
  <div class="reviews-head"><h2>Enough of what we have to say.</h2><p class="lede">Recent reviews from our customers.</p></div>
  <ul class="reviews-list">{"".join(review_card(*review) for review in REVIEWS)}</ul>
</section>

<section class="invite">
  <figure class="invite-media" id="porch-detail" data-dark data-detail-lens>{hero_media('porch', PORCH_ALT, tall_only=True, clip=False)}</figure>
  <div class="invite-txt">
    <p class="invite-beat">Residential porch · Charlotte</p>
    <h2>{CTA}.</h2>
    <p>Careful prep, a clean site at the end of every day, and a written proposal for your project.</p>
    <p class="invite-links"><a class="tlink" href="contact.html">Request a proposal</a><a href="tel:{TEL}">802-PAINTER</a></p>
  </div>
</section>''', over=True)


# Project stories now live in the gallery, with old project URLs kept as redirects.
def POSATTR(fn):
    return f' style="object-position:{POS[LEAD[fn]]}"' if LEAD[fn] in POS else ''


def legacy_page(filename, target, title, label):
    # Legacy stubs point at the clean /work address (never work.html), so Google keeps /work as the canonical.
    target = '/' + target.replace('.html', '', 1)
    with open(filename, 'w', encoding='utf-8') as legacy:
        legacy.write(f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url={target}">
<link rel="canonical" href="{SITE}/work">
<title>{title} · Painting With Purpose</title>
</head>
<body><p><a href="{target}">{label}</a></p></body>
</html>
""")


for fn in ORDER:
    legacy_page(fn, project_link(fn), P[fn]['title'], f'Open {P[fn]["title"]} in the project gallery')


# ---------------------------------------------------------------- services: words only
# (anchor, name, line under it, photo, alt, what "Learn more" opens: a checklist or a sentence)
SV = [('residential', 'Residential painting', 'We’ll restore the beauty of your home and protect it for many years to come.',
       'assets/img/pwp-0695.jpg', 'The blue exterior and white trim of Lake Cottage', ('Interior painting &amp; staining', RESIDENTIAL_LIST)),
      ('commercial', 'Commercial painting', 'High quality painting for the interior and exterior of your commercial property.',
       'assets/img/pwp-0995.jpg', 'A library atrium with timber ceilings and fresh white walls', ('Exterior painting &amp; staining', COMMERCIAL_LIST)),
      ('staining', 'Staining & maintenance', 'Let our team give new life to your deck, porch, or veranda.',
       'assets/ba/deck-01-after.jpg', 'A back deck after washing and a solid stain',
       'Washing, sanding and repair first, then stain or paint for wood, composite and metal decks, porches and verandas.'),
      ('irc', 'IRC compliance inspections', 'Ensure compliance with local jurisdictions to maintain healthy and safe spaces for your tenants.',
       'assets/img/pwp-0631-painter.jpg', 'Painter working by a window on a red-shingled home',
       'For landlords and property managers. As an EPA RRP Certified Firm, we handle any follow-up work in older buildings lead-safe, from the first scrape.'),
      # TODO: swap in the client's drywall photo when it arrives
      ('sheetrock', 'Sheetrock hanging, taping & repairs', 'Impressive sheetrock services to complement our painting abilities.',
       'assets/ba/int-01-after.jpg', 'A finished stair hall, walls smooth and freshly painted',
       'New board hung and taped, plus repairs to holes, cracks and water damage, finished smooth and ready for paint.')]


def svc_more(k, name, more):
    body = (f'<p class="eyebrow">{more[0]}</p><ul class="svc-list">{checklist(more[1])}</ul>' if isinstance(more, tuple) else f'<p>{more}</p>')
    return f'{body}<a class="tlink" href="contact.html?service={k}#proposal">Request a proposal</a>'


svc_cards = ''.join(f'''<li id="{k}" class="svc-card">
    <figure>{img(src, alt, sizes='(max-width: 760px) 100vw, 50vw')}</figure>
    <span class="n">{i:02d}</span><h2>{html.escape(n)}</h2><p>{t}</p>
    <details><summary>Learn more</summary><div class="svc-more">{svc_more(k, n, more)}</div></details>
  </li>''' for i, (k, n, t, src, alt, more) in enumerate(SV, 1))
SERVICE_MAP = open('tools/service-area.svg', encoding='utf-8').read()
page('services.html', 'Services · Painting With Purpose',
     f'Residential and commercial painting, staining and maintenance, IRC compliance inspections, and sheetrock hanging, taping and repairs across {AREA}.',
     f'''<section class="phead">
  <p class="eyebrow">Commercial &amp; residential services</p>
  <h1>Five services, one standard.</h1>
</section>
<section class="svc"><ul class="svc-grid">{svc_cards}</ul></section>
<section class="steps">
  <p class="eyebrow">How a job runs</p>
  {wc('can')}
  <ol>
    <li><h3>Consultation</h3><p>We visit, measure and talk through colors, surfaces and repairs.</p></li>
    <li><h3>Written proposal</h3><p>Scope, schedule and price, in writing.</p></li>
    <li><h3>Prep and paint</h3><p>Protection first, then prep, then paint. The site is cleaned at the end of every day.</p></li>
    <li><h3>Final walkthrough</h3><p>We always inspect our work to make sure our standards and yours are aligned and met.</p></li>
  </ol>
</section>
<section class="area-map" id="area">
  <div class="area-txt">
    <p class="eyebrow">Where we work</p>
    <h2>All of Vermont, and a little past its borders.</h2>
    <p class="lede" id="service-coverage" aria-live="polite">Based in Winooski, we paint throughout Vermont and in neighboring counties in New York and New Hampshire.</p>
    <p><a class="tlink" href="contact.html#proposal">Ask about your town</a> · <a class="tlink" href="https://www.google.com/maps/dir/?api=1&amp;destination=133%20Elm%20Street%2C%20Winooski%2C%20VT%2005404">Directions to our office ↗</a></p>
    <noscript><p>New York: Clinton, Essex, Warren and Washington counties. New Hampshire: Grafton, Sullivan and Cheshire counties.</p></noscript>
  </div>
  <figure class="area-fig" data-service-map>
    <div class="area-toolbar" data-map-controls hidden>
      <div class="area-regions" role="group" aria-label="Service area regions">
        <button type="button" data-map-region="all" aria-pressed="true">All areas</button>
        <button type="button" data-map-region="vt" aria-pressed="false">Vermont</button>
        <button type="button" data-map-region="ny" aria-pressed="false">New York</button>
        <button type="button" data-map-region="nh" aria-pressed="false">New Hampshire</button>
      </div>
      <div class="area-zoom" role="group" aria-label="Map zoom">
        <button type="button" data-map-zoom="-1" aria-label="Zoom out" disabled>−</button>
        <button type="button" data-map-zoom="1" aria-label="Zoom in">+</button>
      </div>
    </div>
    <div class="area-viewport">{SERVICE_MAP}</div>
    <figcaption>Approximate coverage. Choose a region for details, or zoom in and drag to explore.</figcaption>
  </figure>
</section>''', 'services.html')

# ---------------------------------------------------------------- purpose
page('purpose.html', 'Purpose · Painting With Purpose',
     'Painting to make a difference. Painting With Purpose gives 1% of each base painting contract to a charitable cause the client chooses.',
     f'''<section class="phead">
  <p class="eyebrow">Our purpose</p>
  <h1>Painting to make a difference.</h1>
  <p class="lede">We want the work we do to leave something good behind, both on the places we paint and in the communities we call home.</p>
</section>
<figure class="page-photo">{img('assets/img/pwp-1247.jpg', 'The Painting With Purpose booth at a street fair in a Vermont town', eager=True)}</figure>
<section class="prose">
  <p class="big">One project. A cause that matters to you.</p>
  <p>When your project is complete, Painting With Purpose gives 1% of your base painting contract to a charitable cause you choose. It doesn’t add anything to your price.</p>
  <p>Our giving started with a focus on housing in Vermont. We’re expanding it because different causes matter to different people. If there’s an organization doing work you believe in, tell us about it. If you’re not sure where to start, we can suggest local nonprofits to explore.</p>
  <p><a class="tlink" href="about.html">Read our story</a></p>
</section>
<figure class="wc-band">{wc('church')}</figure>
<section class="quote">
  <p class="big">Let’s talk about your project.</p>
  <p><a class="tlink" href="contact.html#proposal">Request a proposal</a></p>
</section>''', 'purpose.html')

# ---------------------------------------------------------------- about: interview-style adaptation of Zach's written account
STORY = [
    ('2021', 'How it started', 'What got you into painting in the first place?', [
        'I was in a marketing class when someone from Collegiate Entrepreneurs came in and gave a one-minute pitch for an internship. It was painting, but you also got to learn how to run a business. I’d spent two years running a mobile auto-detailing business, so when the sign-up sheet came around, I put my name down.',
        'That fall I heard Paul Dragon talk about what local nonprofits were doing in Burlington. Then, over winter break, I saw people downtown trying to stay warm at bus stops and on park benches. It made me think about what I could do with the business experience I already had.',
        'I got a job with a local painting company to learn the trade while I was still in school. That’s where I met Josh. We cared about the same little details, and by the end of January I could see us starting something together.']),
    ('2022', 'Painting With Purpose', 'What did you and Josh want the business to do?', [
        'We started Painting With Purpose in February 2022. We wanted to do good work around Burlington and put part of what we earned toward helping people get into stable housing. A security deposit, the first month’s rent, or a utility bill can be the thing that stands in the way.',
        'Our first job in March was a whole-house interior. We painted the ceilings, walls, trim, and doors. By the end of our first fall, the four of us had done more than 40 jobs and raised more than $10,500.']),
    ('2023', 'One hundred jobs', 'When did it start to feel like the company had grown?', [
        'By the time I graduated in the summer of 2023, we’d finished more than 100 jobs and grown to 14 people. We’d also given $15,000 toward helping people facing homelessness in Vermont. That was a big deal to me. It showed we could grow the painting business and do more for the community at the same time.']),
    ('2024', 'The Meyers Cup', 'What did winning the Meyers Cup change for you?', [
        'Josh, Jake Falanga, and I spent months preparing for the first Joy and Jerry Meyers Cup at UVM. We won $212,500 and support from local businesses. For us, the biggest change was practical: we could stop working out of sheds and basements and move into a real shop and office on Elm Street in Winooski.',
        'Jake took a job back home in Connecticut later that year, and we worked out a buyout. We still work out of the Winooski shop today.']),
    ('Today', 'A wider purpose', 'What does “with purpose” mean to you now?', [
        'Josh sold me his share in early 2026 and went on to start Serenity Painting in Colchester. The way I think about this company now is pretty simple: I want our crew to earn a living wage and be treated well, and I want the work we do to help the people around us.',
        'We give 1% of each base painting contract to a charitable cause our client chooses. The causes can change from one job to the next. The point is to help where it matters to the people we’re working with.']),
]
ABOUT_PHOTOS = {
    '2021': ('assets/img/pwp-0631-painter.jpg', 'A Painting With Purpose painter on a ladder at the New England Gable project'),
    '2022': ('assets/img/pwp-1094.jpg', 'Slate-painted built-in shelving framed by a white interior'),
    '2023': ('assets/img/pwp-0179.jpg', 'Painted exterior details of Sigma Phi House in Burlington'),
    '2024': ('assets/img/crew-three.jpg', 'Three Painting With Purpose painters on a job, with ladders and drop cloths'),
    'Today': ('assets/img/pwp-0995.jpg', 'Light-filled library atrium with fresh white walls and timber ceilings'),
}


def about_tab(year):
    key = year.lower()
    return f'<button id="timeline-{key}" type="button" role="tab" aria-controls="chapter-{key}" aria-selected="false" tabindex="-1">{year}</button>'


def chapter(year, h, question, paras):
    key = year.lower()
    src, alt = ABOUT_PHOTOS[year]
    return f'''<section class="ab-ch" id="chapter-{key}" data-timeline-panel>
  <div class="ab-words">
    <div class="ab-yr"><p class="eyebrow">{year}</p><h3>{h}</h3></div>
    <div class="ab-txt">
      <div class="ab-question"><p class="eyebrow">Interviewer</p><p>{html.escape(question)}</p></div>
      <div class="ab-answer"><p class="eyebrow">Zach</p>{"".join(f"<p>{t}</p>" for t in paras)}</div>
    </div>
  </div>
  <figure class="ab-photo">{img(src, alt, sizes="(max-width: 760px) 100vw, 40vw")}</figure>
</section>'''


page('about.html', 'About · Painting With Purpose',
     'Founded in 2022 by Zach Dunn and Josh Malek, winners of the first Meyers Cup, working from Winooski. 1% of every base contract goes to a cause the client chooses.',
     f'''<figure class="about-hero">
  {img('assets/img/pwp-1247.jpg', 'The Painting With Purpose booth at a street fair in a Vermont town', eager=True)}
</figure>
<section class="phead about-intro">
  <p class="eyebrow">About us</p>
  <h1>A sign-up sheet, a cold walk, and a friendship on a paint crew.</h1>
  <p class="lede">Zach Dunn and Josh Malek founded Painting With Purpose in February 2022 to do careful painting work and give back to Vermont communities. Since then the company has completed well over 100 jobs, won the inaugural Joy and Jerry Meyers Cup, and works from its own shop in Winooski.</p>
</section>
<section class="about-timeline" aria-labelledby="about-timeline-title" data-about-timeline>
  <h2 id="about-timeline-title">Our story, year by year.</h2>
  <p class="about-adapted">An interview-style retelling based on founder Zach Dunn’s written account.</p>
  <div class="about-years" role="tablist" aria-label="Years in our story" hidden>{"".join(about_tab(year) for year, _, _, _ in STORY)}</div>
  {chr(10).join(chapter(*c) for c in STORY)}
</section>
<section class="ab-end">
  <p class="big">When you hire Painting With Purpose, you can expect careful work, clear communication, and the knowledge that part of what you pay goes back into the community we all share.</p>
  <p class="invite-links"><a class="tlink" href="contact.html">Request a free consultation</a><a href="tel:{TEL}">802-PAINTER</a></p>
</section>''', 'about.html')

# ---------------------------------------------------------------- careers
page('careers.html', 'Careers · Painting With Purpose', 'Get to know the Painting With Purpose crew in Vermont and introduce yourself to the team.',
     f'''<figure class="careers-hero">
  {img('assets/img/crew-three.jpg', 'Three Painting With Purpose crew members on a job with their ladders and drop cloths', eager=True)}
</figure>
<section class="careers-intro">
  <div>
    <p class="eyebrow">Careers</p>
    <h1>Join our growing team of painters.</h1>
    <a class="tlink" href="#apply">Introduce yourself ↓</a>
  </div>
  <div class="careers-voice">
    <p class="eyebrow">A note from Zach</p>
    <p class="big">I look for people I’d want to work next to.</p>
    <p>Painting skill matters. So does how you show up. Come prepared, take care of the client’s space, and help the person working next to you. I’d rather hear where you want to get better than have you tell me you already know it all.</p>
    <p class="careers-signature">Zach Dunn <span>Founder, Painting With Purpose</span></p>
  </div>
</section>
<section class="careers-work" aria-label="Working with us">
  <article>
    <p class="eyebrow">On the job</p>
    <h2>Good work starts before you open the paint.</h2>
    <p>We work in homes and commercial buildings across Vermont and nearby towns. We protect the space, do the prep right, and clean up before we leave. It’s work you can point to at the end of the day and be proud to put your name on.</p>
  </article>
  <article>
    <p class="eyebrow">Room to grow</p>
    <h2>Get better at the trade and earn more responsibility.</h2>
    <p>I want people to learn different kinds of work and, when they’re ready, have a chance to run a job of their own. We pay weekly, provide uniforms, and have paid holidays. We’ll talk through pay, scheduling, and benefits for the role when we connect.</p>
  </article>
</section>
<section class="form-sec careers-apply" id="apply">
  <div>
    <p class="eyebrow">Get in touch</p>
    <h2>Tell me a little about yourself.</h2>
    <p>Tell me what kind of work you’ve done and what you’d like to do next. You don’t need a cover letter to start the conversation.</p>
    <p>You can also email <a class="tlink" href="mailto:{EMAIL}?subject=Painting%20With%20Purpose%20career%20inquiry">{EMAIL}</a> directly.</p>
  </div>
  <form class="form" data-form="career" data-email-to="{EMAIL}" action="mailto:{EMAIL}" method="post" enctype="text/plain" novalidate>
    <label class="field"><span>Name</span><input name="name" autocomplete="name" maxlength="100" required></label>
    <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" maxlength="150" required></label>
    <label class="field"><span>Phone (optional)</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="40"></label>
    <label class="field"><span>Town (optional)</span><input name="town" autocomplete="address-level2" maxlength="100"></label>
    <label class="field"><span>Years of painting experience</span><select name="years"><option value="">Choose one (optional)</option><option>Less than 1</option><option>1 to 2</option><option>3 to 5</option><option>6 to 10</option><option>More than 10</option></select></label>
    <label class="field"><span>Tell us about your experience</span><textarea name="exp" rows="4" maxlength="900" placeholder="The kind of work you’ve done and what you’d like to do next" required></textarea></label>
    <div class="career-send">
      <button class="btn submit" type="submit">Open application email</button>
      <p class="consent">This opens a draft in your email app. Nothing is sent until you send it. You can attach a résumé there if you want.</p>
    </div>
    <p class="form-ok" role="status" hidden>Review and send the draft in your email app. If it didn’t open, <a class="tlink" data-career-draft href="mailto:{EMAIL}">try opening the draft again</a> or email us directly.</p>
  </form>
</section>''', 'careers.html', og='assets/img/crew-three.jpg')

# ---------------------------------------------------------------- contact: the porch again, as the invitation
HEARD = ['Google', 'Instagram', 'Facebook', 'Front Porch Forum', 'A friend or neighbor', 'Seen us around', 'Other']
MAP_EMBED = 'https://maps.google.com/maps?q=133+Elm+Street,+Winooski,+VT+05404&t=k&z=18&output=embed'
page('contact.html', 'Request a proposal · Painting With Purpose', f'Request your free consultation today. Call 802-PAINTER or send us your project. Serving {AREA}.',
     f'''<section class="contact">
  <figure class="contact-media">{hero_media('porch', PORCH_ALT, eager=True, tall_only=True, clip=False)}</figure>
  <div class="contact-txt">
    <p class="eyebrow">Contact us</p>
    <h1 id="proposal">Request a proposal.</h1>
    <p class="lede">Our team is ready to start your next painting project, no matter how big or small. Call or text <a class="tlink" href="tel:{TEL}">802-PAINTER</a>, email <a class="tlink" href="mailto:{EMAIL}">{EMAIL}</a>, or use the form.</p>
    <p class="season">We are currently scheduling exterior painting consultations for projects to perform in exterior season 2027.</p>
    <form class="form" data-form="estimate" data-endpoint="/api/lead" data-org="{PORTAL_ORG}" novalidate>
      <label class="field"><span>First and last name</span><input name="name" autocomplete="name" required></label>
      <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
      <label class="field"><span>Phone</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" required></label>
      <label class="field"><span>Address</span><input name="address" autocomplete="street-address" placeholder="Where the work is"></label>
      <label class="field"><span>Service</span><select name="service">{"".join(f'<option data-k="{s[0]}">{html.escape(s[1])}</option>' for s in SV)}<option>Not sure yet</option></select></label>
      <label class="field"><span>Tell us about your project</span><textarea name="msg" rows="3" placeholder="Rooms or surfaces, what you have in mind"></textarea></label>
      <label class="field"><span>Do you have any timing requirements?</span><input name="timing" placeholder="Optional"></label>
      <label class="field"><span>Where did you hear about us?</span><select name="heard"><option value="">Choose one</option>{"".join(f"<option>{h}</option>" for h in HEARD)}</select></label>
      <label class="field" data-heard-other hidden><span>Please tell us where</span><input name="heard_other" maxlength="200" placeholder="For example, a local event" disabled></label>
      <div class="hp" aria-hidden="true"><label>Leave blank<input name="hp_fax2" tabindex="-1" autocomplete="nope"></label></div>
      <button class="btn submit" type="submit">Request a proposal</button>
      <p class="consent">By sending, you agree Painting With Purpose may call or text you about this request. Message and data rates may apply. Reply STOP to opt out.</p>
      <p class="form-ok" role="status" hidden>Thanks, we have it. Someone from Painting With Purpose will be in touch soon, usually the same day.</p>
      <p class="form-err" role="alert" hidden></p>
    </form>
  </div>
</section>
<section class="visit">
  <div class="visit-txt">
    <p class="eyebrow">General information</p>
    <p class="addr-big">{ADDRESS}</p>
    <dl class="hours">{"".join(f'<div><dt>{d}</dt><dd>{h}</dd></div>' for d, h in HOURS)}</dl>
    <p class="visit-social">{" · ".join(f'<a class="tlink" href="{u}" target="_blank" rel="noopener">{n}</a>' for n, u in SOCIALS)}</p>
  </div>
  <div class="visit-map"><iframe src="{MAP_EMBED}" title="Satellite view of the Painting With Purpose office at 133 Elm Street, Winooski" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
</section>''', 'contact.html', og=PORCH_PHOTO)


# ---------------------------------------------------------------- portfolio: one deep collage, the bigger the job the bigger the frame
# Each tile opens the job: its story, its scope and every photo of it, prep included. Sizes: xl and l are the signature
# jobs, t is a tall frame, w a wide one, m a single cell. Order is the reading order; the grid packs the gaps.
NEVER = {'assets/img/pwp-0735.jpg', 'assets/img/pwp-1343.jpg'}
COLLAGE = [('project-sigma-phi-house.html', 'xl'), ('ext-07', 't'), ('project-navy-recruiting-office.html', 'l'), ('com-02', 'l'), ('project-queen-anne-victorian.html', 'xl'),
           ('int-03', 'w'), ('ext-02', 't'), ('project-residential-interior.html', 'l'), ('project-library.html', 'xl'), ('deck-02', 'm'), ('ext-05', 't'), ('project-kitchen-and-staircase.html', 'l'),
           ('project-built-ins-and-porch.html', 'l'), ('int-02', 'w'), ('ext-04', 't'), ('project-red-shingle-colonial.html', 'l'),
           ('int-01', 'm'), ('deck-04', 't'), ('project-lake-cottage.html', 'l'), ('deck-01', 'w'), ('ext-03', 't'), ('ext-06', 't'),
           ('project-dealership.html', 'l'), ('ext-08', 'm'), ('deck-03', 'w'), ('ext-09', 't'), ('int-04', 'm'), ('ext-01', 'm'),
           ('rot-01', 'm'), ('int-05', 'm')]
TFD = {t['id']: t for t in TF}


def thumb(src):
    for v in (src.replace('.jpg', '-md.jpg'), src.replace('.jpg', '-th.jpg')):
        if os.path.exists(v):
            return v
    return src


def job(key):
    """The tile and photo set for a project or a before/after transformation."""
    if key in P:
        d = P[key]
        pics = dict.fromkeys([LEAD[key]] + [g[1] for g in d.get('gallery', [])] + ([MORE[key]] if key in MORE else []))
        return (key.removesuffix('.html'), d['title'], d['kind'], d['lede'], LEAD[key], [(x, '') for x in pics if x not in NEVER])
    t = TFD[key]
    return (key, t['title'], t['cat'].capitalize(), t['note'], f'assets/ba/{key}-after.jpg',
            [(f'assets/ba/{key}-after.jpg', 'Finished'), (f'assets/ba/{key}-before.jpg', 'Where it started')])


def tile(key, size):
    k, title, eyebrow, _, src, _ = job(key)
    return (f'<li class="cl cl-{size}"><button type="button" data-job="{k}" aria-haspopup="dialog">'
            f'<img src="{thumb(src)}" alt="" loading="lazy" decoding="async"{POSATTR(key) if key in P else ""}>'
            f'<span class="cl-cap"><span class="cl-e">{eyebrow}</span><span class="cl-t">{title}</span></span></button></li>')


def job_figure(key, title, x, label, index):
    alt = html.escape(plain(title) + ", " + (label.lower() or ("project overview" if index == 0 else f"detail {index}")), quote=True)
    slot = {'project-library.html': 'library', 'project-queen-anne-victorian.html': 'victorian'}.get(key) if index == 0 else None
    media = hero_media(slot, alt) if slot else img(x, alt, sizes='(max-width: 760px) 100vw, 60vw')
    return (f'<figure{" class=job-motion" if slot else ""}>{media}'
            + (f'<figcaption>{label}</figcaption>' if label else '') + '</figure>')


def job_sheet(key):
    k, title, eyebrow, note, _, pics = job(key)
    d = P.get(key)
    details = ''
    if d:
        paragraphs = ''.join(f'<p>{t}</p>' for t in d['text'] + d.get('story', []))
        facts = d['facts'].replace('<dt>', '<div><dt>').replace('</dd>', '</dd></div>')
        facts += '<div><dt>Photography</dt><dd>Gabe Dunn</dd></div>'
        details = f'''<section class="job-detail"><h3 class="eyebrow">The story</h3><div class="job-story">{paragraphs}</div></section>
      <section class="job-detail"><h3 class="eyebrow">Project details</h3><dl class="credits">{facts}</dl></section>
      <section class="job-detail"><h3 class="eyebrow">Color palette</h3><div class="palette">{d['palette']}</div></section>'''
    figs = [job_figure(key, title, x, label, i) for i, (x, label) in enumerate(pics)]
    return f'''<article class="job" id="job-{k}" hidden>
    <header class="job-head"><p class="eyebrow">{eyebrow}</p><h2 id="title-{k}" tabindex="-1">{title}</h2><p>{note}</p></header>
    <div class="job-media"><div class="job-cover">{figs[0]}</div>
      <div class="job-pics">{"".join(figs[1:])}</div>
    </div>
    <div class="job-txt"{"" if details else " hidden"}>{details}</div>
  </article>'''


page('work.html', 'Work · Painting With Purpose', 'Homes, halls and storefronts painted by Painting With Purpose across Greater Burlington.',
     f'''<section class="collage work-gallery" id="project-gallery" aria-labelledby="gallery-title">
  <p class="eyebrow">Our work</p>
  <h1 id="gallery-title">Project gallery.</h1>
  <p class="lede">Open a project to see the work up close.</p>
  <ul>{"".join(tile(k, z) for k, z in COLLAGE)}</ul>
</section>
<dialog class="job-dlg" aria-label="Project details">
  <div class="job-tools"><button class="job-x" type="button" data-close>Close <span aria-hidden="true">×</span></button></div>
  {"".join(job_sheet(k) for k, _ in COLLAGE)}
</dialog>''', 'work.html')

legacy_page('transformations.html', 'work.html#project-gallery', 'Portfolio moved', 'Open the project gallery')

# ---------------------------------------------------------------- 404 (Vercel serves 404.html for missing paths)
page('404.html', 'Page not found · Painting With Purpose', 'This page could not be found.',
     '''<section class="phead nf">
  <p class="eyebrow">404</p>
  <h1>This page isn’t here.</h1>
  <p class="lede">The link may be old, or the page may have moved.</p>
  <p class="nf-links"><a class="tlink" href="index.html">Home</a><a class="tlink" href="work.html">Work</a><a class="tlink" href="contact.html">Contact</a></p>
</section>''')
# the 404 can be served at any depth, so its links start from the site root
nf = open('404.html', encoding='utf-8').read()
for attr in ('href="', 'src="', 'srcset="'):
    nf = nf.replace(attr + 'assets/', attr + '/assets/')
import re
nf = re.sub(r'href="([a-z0-9-]+\.html)', r'href="/\1', nf)
open('404.html', 'w', encoding='utf-8').write(nf)
# Search engines: a sitemap of the real pages (clean addresses) and a robots.txt that points to it.
# Submit https://www.pwpvt.com/sitemap.xml in Google Search Console once the property is verified.
SITEMAP_PAGES = ['index.html', 'services.html', 'work.html', 'purpose.html', 'about.html', 'careers.html', 'contact.html']
with open('sitemap.xml', 'w', encoding='utf-8') as sm:
    sm.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
    for fn in SITEMAP_PAGES:
        sm.write(f'  <url><loc>{SITE}/{clean_path(fn)}</loc></url>\n')
    sm.write('</urlset>\n')
with open('robots.txt', 'w', encoding='utf-8') as rb:
    rb.write(f'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {SITE}/sitemap.xml\n')
print('built')
