# Garaje de Mods · GTA V

Node.js + SQLite. Cuentas con verificación por correo, mods con carpetas y archivos (SHA-256), aprobación por admin.

## Probar en local
    npm install
    npm start        # http://localhost:3000
Sin SMTP, el enlace de verificación aparece en la consola. Para ser admin, arranca con `ADMIN_EMAIL=tu@correo npm start` y regístrate con ese correo.

## Render
1. Sube esta carpeta a un repositorio de GitHub.
2. New > Web Service. Build: `npm install`. Start: `npm start`.
3. Añade un Disk en `/data` (si no, se pierden los archivos y usuarios en cada despliegue).
4. Variables de entorno: las de `.env.example` y `NODE_ENV=production`.

## Seguridad incluida
Contraseñas con bcrypt, cookies httpOnly, cabeceras helmet, cabecera anti-CSRF, límite de intentos, lista de extensiones permitidas, nombres de archivo aleatorios en disco y revisión del admin antes de publicar cualquier mod o cambio.
Los .dll y .asi son código ejecutable: revisa cada uno antes de aprobar.

## Recuperar contraseña
En «Entrar» hay un enlace «¿Olvidaste tu contraseña?». El correo lleva un enlace de un solo uso, válido 1 hora (en el servidor solo se guarda su hash). Al cambiarla se cierran todas las sesiones abiertas. Hace falta `SMTP_URL` y `BASE_URL` correctos para que el enlace apunte a tu dominio.

## Correo con Gmail
1. En tu cuenta de Google activa la verificación en dos pasos.
2. Crea una «contraseña de aplicación» (Cuenta de Google > Seguridad > Contraseñas de aplicaciones).
3. Pon `GMAIL_USER` y `GMAIL_APP_PASSWORD` en las variables de entorno de Render. Al arrancar, los logs dicen «Correo listo» si funciona.

Gmail permite unos 500 correos al día en cuentas personales. Los usuarios pueden registrarse con cualquier proveedor (Gmail, Outlook, Yahoo, iCloud, dominios propios…); Gmail solo es el remitente. Si a alguien no le llega el correo, que mire spam.

## Descargas: términos + captcha de Cloudflare
Al pulsar Descargar, la persona acepta los términos (`public/terminos.html`) y supera Cloudflare Turnstile. El servidor verifica el captcha, guarda la aceptación (usuario, archivo, versión y fecha) y entrega un ticket de un solo uso que caduca en 2 minutos; sin ticket no hay descarga.
1. En Cloudflare: Turnstile > Add widget, añade el dominio de tu web (el de Render) y modo Managed.
2. Copia la Site key y la Secret key a `TURNSTILE_SITEKEY` y `TURNSTILE_SECRET`.
3. En producción, sin `TURNSTILE_SECRET` las descargas se bloquean. En local sin claves se omite el captcha.
Los tickets viven en memoria: con una sola instancia de Render funciona bien. Si escalas a varias, habría que moverlos a la base de datos.
