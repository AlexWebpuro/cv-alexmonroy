# CV online · Alexander Monroy

CV bilingüe (español e inglés) de Alexander Monroy, desarrollador WordPress y E-commerce.
Se publica en **https://cv.alexmonroy.com** y cada versión queda guardada en el historial de este repo.

## Cómo actualizar el CV

1. Edita **`content/cv.json`**: textos en español (`es`), inglés (`en`) y proyectos (`projects`).
2. Haz commit y push a `main`.
3. GitHub Actions construye el sitio, genera los PDF y sube todo por FTP.

## Qué se genera (`dist/`)

| Archivo | Qué es |
|---|---|
| `index.html` | CV web en español |
| `en/index.html` | CV web en inglés |
| `Alexander-Monroy-CV-ES.pdf` / `-EN.pdf` | PDF para descargar |
| `img/` | Capturas de los proyectos, descargadas desde alexmonroy.com en cada build |

### Por qué el PDF es distinto de la web

Los filtros automáticos de los reclutadores (ATS) leen mejor un documento sencillo. Por eso el PDF:

- es texto real (se puede seleccionar y copiar), sin imágenes ni íconos;
- usa una sola columna, sin tablas, y deja el contacto en el cuerpo, no en el encabezado;
- usa títulos estándar: *Experiencia profesional / Work Experience*, *Habilidades técnicas / Technical Skills*, *Educación / Education*;
- repite las palabras clave de las ofertas de trabajo: WordPress, WooCommerce, Shopify, PHP, etc.

La web, en cambio, es la versión visual con capturas para los humanos.

## Trabajar en local

```bash
npm install
npx playwright install chromium
npm run build
npm run preview   # abre dist/ en http://localhost:3000
```

Para usar imágenes propias en vez de descargarlas, guárdalas como `assets/img/<slug-del-proyecto>.webp`
(por ejemplo `assets/img/wuuff-puppy.webp`).

## Despliegue

`.github/workflows/deploy.yml` usa estos secrets del repo:

- `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`
- `FTP_SERVER_DIR` (opcional): carpeta destino en el servidor; termina en `/`. Por defecto es `./`.

## Analítica

Los IDs van en `content/cv.json` → `analytics` (son públicos: quedan visibles en el HTML de la página).
Si prefieres, una Variable del repo con el mismo propósito tiene prioridad sobre el JSON.

| Campo en `analytics` | Variable del repo | Ejemplo | Herramienta |
|---|---|---|---|
| `ga4` | `GA_MEASUREMENT_ID` | `G-XXXXXXXXXX` | Google Analytics 4 (propiedad "CV Alexander Monroy"). Opción recomendada |
| `gtm` | `GTM_ID` | `GTM-XXXXXXX` | Google Tag Manager (opcional; los eventos llegan como `dataLayer.push({event: ...})`) |
| `clarity` | `CLARITY_ID` | `zlfntssacm` | Microsoft Clarity (mapas de calor y grabaciones) |

Si un campo está vacío, la página no carga ese script.
Usa **GA4 o GTM, no los dos con GA4 adentro**, para no contar dos veces cada visita.

### Eventos que se envían a GA4

| Evento | Cuándo | Parámetros |
|---|---|---|
| `whatsapp_click` | Clic en cualquier botón de WhatsApp | `position` (hero, cta, float) |
| `pdf_download` | Descarga del PDF | `position` (nav, cta) |
| `email_click` | Clic en el correo | `position` |
| `project_click` | Clic en la captura de un proyecto | `label` (nombre del proyecto) |
| `all_projects_click` | Clic en "Ver todos mis proyectos" | `position` |
| `profile_click` | Clic en LinkedIn o GitHub | `label` |
| `language_switch` | Cambio de idioma | — |
| `video_start` / `video_*` | Reproducción del video (YouTube lo mide la medición mejorada de GA4) | — |

Todos los eventos llevan `cv_language` (es/en). Marca como **eventos clave** `whatsapp_click`, `pdf_download` y `email_click`.

El enlace a cv.alexmonroy.com dentro del PDF lleva `utm_source=cv_pdf`, así sabes cuántas visitas llegan desde el PDF.
Cuando apliques a una vacante, comparte el enlace con UTM, por ejemplo:
`https://cv.alexmonroy.com/en/?utm_source=linkedin&utm_medium=application&utm_campaign=empresa-x`
