# Campus360, prototypes MVP 2

Trois écrans pour juger la direction visuelle. Application séparée : elle n'importe rien de `frontend/`, n'appelle aucune API et `compose.yaml` ne la construit pas.

```
npm install
npm run dev
```

Puis http://localhost:5180

| Adresse | Écran |
|---|---|
| `#/` | Accueil, maquette 3D pilotée par le défilement |
| `#/espace` | Tableau de bord étudiant |
| `#/evenements` | Découverte des événements |

## Données

`src/snapshot.json` est une copie du contenu public (événements, clubs). `src/data.js` y ajoute trois événements fictifs, une étudiante fictive et une date figée au 25 décembre 2026. Les réservations restent en mémoire et disparaissent au rechargement. Les réponses de l'assistant sont écrites à l'avance.

## À confirmer

- L'emplacement des salles dans la maquette (`ANCHORS` et les fenêtres dans `src/campus-scene.js`).
- Le calendrier, la connexion et les pages de gestion ne sont pas prototypés.
