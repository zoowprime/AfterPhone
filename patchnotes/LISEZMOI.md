# Patch notes automatiques

Chaque fichier `.json` de ce dossier est un patch note. Il part avec le site (`/patchnotes.json`), puis AfterBot
le publie sur Discord, une seule fois, dans les 5 minutes qui suivent la mise en ligne.

## Dans quel dépôt mettre la fiche

Une seule fiche par nouveauté, jamais dans les deux dépôts :

- **La nouveauté touche AfterPhone** (panel ou téléphone), même si elle touche aussi le bot : ici.
- **La nouveauté est seulement côté bot** : `patchnotes/` d'**AfterBot**.

## Écrire une fiche

Nom du fichier : `AAAA-MM-JJ-sujet.json` (minuscules, chiffres, tirets).

```json
{
  "titre": "Les fast-foods ouvrent leurs portes",
  "intro": "Une phrase pour donner envie (facultatif).",
  "ajouts": ["**Cuisine** : cuis les steaks et monte les burgers en 3D."],
  "ameliorations": ["**Mini-jeux** : rythme plus lent."],
  "corrections": ["Le téléphone tient de nouveau en entier dans l'écran."],
  "suppressions": ["La commande /telephone : tout se fait dans le panel."]
}
```

- `titre` : 60 caractères au plus. Il est écrit en grand sur la bannière, donc plus il est court, mieux c'est.
- Au moins une ligne dans une rubrique. Une rubrique vide peut être retirée. 250 caractères au plus par ligne.
- Pour les joueurs : dire ce qui change en jeu, en français simple. Pas de nom de fichier, de test ni de mot technique.
- Ne jamais révéler : outils du staff, recettes et lieux illégaux, codes d'accès, failles corrigées.
- Rien à annoncer (nettoyage, tests, réglage interne) : pas de fiche.

Une fiche déjà publiée n'est ni modifiée ni renvoyée. Une fiche de plus de 30 jours n'est pas publiée.

`npm run build` vérifie toutes les fiches de ce dossier.
