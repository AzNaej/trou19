# Trou 19

Application web installable (PWA) pour tenir les scores et les comptes des jeux de golf : **Wolf, Skins, Nassau, Stableford et stroke play**. Elle fonctionne entièrement hors ligne, et les données restent sur le téléphone.

HTML, CSS et JavaScript sans dépendance ni étape de compilation : le dossier se met en ligne tel quel.

## Mettre en ligne

L'app doit être servie en **HTTPS** : sans lui, ni installation ni mode hors ligne. Elle marche à la racine d'un domaine comme dans un sous-dossier.

**Choisissez une seule adresse avant d'installer l'app sur les téléphones.** Les données sont liées à l'adresse : une app installée depuis GitHub Pages ne voit pas les parties de celle installée depuis OVH. Pour passer de l'une à l'autre : Réglages > Exporter, puis Importer.

### GitHub Pages

L'app est servie sur **https://aznaej.github.io/trou19/**, depuis la branche `main`. Chaque envoi sur `main` met le site à jour en une minute ou deux :

```bash
git add .
git commit -m "Description du changement"
git push
```

Pour publier votre propre copie : dupliquez le dépôt, puis **Settings > Pages > Deploy from a branch**, branche `main`, dossier `/ (root)`. Avec un compte GitHub gratuit, Pages demande un dépôt public.

### OVH, hébergement mutualisé

1. Dans l'espace client, vérifiez que le certificat SSL du domaine est actif.
2. En FTP ou SFTP, envoyez le contenu de ce dossier dans `www/`, ou dans un sous-dossier comme `www/golf/`.
3. Vérifiez que **`.htaccess`** est bien parti : les logiciels FTP masquent souvent les fichiers qui commencent par un point. Il force HTTPS et règle le cache.

`tests/`, `README.md`, `.gitignore` et `.nojekyll` ne servent pas en ligne.

### OVH, VPS avec nginx

`.htaccess` n'est lu que par Apache. Avec nginx, l'équivalent est :

```nginx
server {
  listen 443 ssl;
  server_name golf.exemple.fr;
  root /var/www/trou19;
  index index.html;
  # ssl_certificate et ssl_certificate_key : fournis par certbot

  location ~ \.(html|js|css|json)$ {
    add_header Cache-Control "no-cache";
  }
}
```

## Publier une nouvelle version

1. Augmentez `VERSION` dans `service-worker.js` (`1.0.0` devient `1.0.1`).
2. Si vous ajoutez ou renommez un fichier, mettez à jour la liste `ASSETS` juste en dessous.
3. Remettez les fichiers en ligne.

Sans le changement de `VERSION`, les téléphones déjà équipés gardent l'ancienne app. Avec lui, l'accueil propose « Mettre à jour » ; les parties sont conservées.

## Installer sur le téléphone

- **iPhone** : dans Safari, Partager > Sur l'écran d'accueil. Ouvrez l'app une première fois avec du réseau. Installez avant de commencer une partie : l'app installée ne reprend pas les données saisies dans Safari.
- **Android** : bouton « Installer » de l'accueil, ou menu ⋮ de Chrome.

L'accueil affiche « Prête à fonctionner sans réseau » quand tout est en cache.

## Règles retenues

| Jeu | Choix de calcul |
| --- | --- |
| Tous | Seuls les trous complets comptent. Une balle relevée ne gagne jamais un trou. |
| Coups rendus | Écart avec le meilleur joueur (Wolf, Skins, Nassau) ou handicap entier (Stableford). Réglable à chaque partie. Sur 9 trous, l'index est divisé par deux. |
| Wolf | Partenaire : 1 pt chacun. Solitaire : 4 pts, sinon 1 pt à chaque adversaire. Aveugle : 8 pts, sinon 2. Avec report, le trou suivant compte ×2, ×3… Au 17 et au 18, égalité en dernière place départagée par l'ordre de rotation. |
| Skins | Report activé par défaut. Les skins restants après le dernier trou ne sont pas attribués. |
| Nassau | À quatre : meilleure balle de chaque équipe. Relance à 2 down sur l'aller et le retour, en option sur le total. Une relance menée de 2 en déclenche une autre. Sur 9 trous : un seul match. |
| Stableford | Albatros 5, eagle 4, birdie 3, par 2, bogey 1, double et plus 0. Classement en net si les coups rendus sont actifs. |
| Mise | Wolf, Skins, Stableford : chaque paire de joueurs règle son écart. Nassau : une mise par match et par relance. |

## Structure

```
index.html              page unique
manifest.json           nom, icônes, couleurs, mode plein écran
service-worker.js       cache hors ligne et mises à jour
.htaccess               HTTPS et cache pour Apache (OVH mutualisé)
css/styles.css
icons/
js/
  app.js                démarrage, routes, reprise de partie
  store.js              localStorage, sauvegarde et restauration
  model.js              création d'une partie
  pwa.js                installation, hors ligne, mises à jour
  share.js              résumé texte pour WhatsApp
  format.js             montants, dates, noms de scores
  engine/               règles des jeux, sans aucun lien avec l'affichage
  ui/                   un fichier par écran
tests/                  tests du moteur, à ouvrir dans un navigateur
```

## Essayer en local

```bash
python3 -m http.server 8080
```

Puis ouvrez `http://localhost:8080`. Les tests du moteur sont sur `http://localhost:8080/tests/`.
