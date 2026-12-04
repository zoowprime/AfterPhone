# Fonds d'écran After Phone

Pose tes dessins dans ce dossier (png, jpg, jpeg, webp, gif ou svg).
Ils apparaissent tout seuls dans **Réglages > Fond d'écran** au prochain
`npm run dev` / `npm run build`. Le nom affiché vient du nom du fichier :
`nuit-sur-la-ville.png` devient « Nuit sur la ville ».

## Taille à dessiner

L'écran du téléphone mesure **368 × 822** points (rapport ≈ 1 : 2,23).

- **Recommandé : 1104 × 2466 px** (×3, net sur tous les écrans)
- Plus léger : 736 × 1644 px (×2)
- Export conseillé : JPG ou WebP qualité ~85 % (moins de 500 Ko si possible)

L'image remplit l'écran en mode « cover » : sur certains téléphones, quelques
pixels peuvent être rognés sur les bords. Garde donc **~40 px de marge** à
gauche et à droite sans rien d'important.

## Zones à garder libres (en pixels, sur une image 1104 × 2466)

| Zone | Position | Pourquoi |
|---|---|---|
| Barre d'état + Dynamic Island | haut, de 0 à 175 px | heure, batterie, île noire au centre (x 363 → 741, y 36 → 147) |
| Écran verrouillé : heure + date | de 435 à 830 px | la grosse horloge |
| Écran verrouillé : notification | de 1170 à 1330 px | la bulle « After Phone verrouillé » |
| Écran verrouillé : boutons du bas | de 2050 à 2310 px | les deux ronds en bas |
| Accueil : titre | de 300 à 470 px | « After Story / After Phone » |
| Accueil : icônes | de 700 à 1300 px | la grille d'apps (descend si tu ajoutes des apps) |
| Accueil : dock | de 2076 à 2340 px | la barre d'icônes en bas |
| Barre du bas | les 80 derniers px | le trait blanc « retour à l'accueil » |

Le centre de l'image (environ de 1300 à 2050 px) est la zone la plus libre :
c'est là que ton dessin principal se verra le mieux.
