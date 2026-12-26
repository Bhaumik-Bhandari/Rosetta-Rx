<!-- Owner: A | explain: Sets the ownership boundaries for the team after handoff. It lets each teammate know which folders they maintain and where contracts are shared. -->
# Ownership

| Folder | Owner after handoff |
|---|---|
| repo root, `docs/`, `shared/`, `client/src/{app,auth,db,sync,components,styles,services/apiClient.js}`, `client/src/features/{capture,timeline,qr,supervisor}`, `client/public/{manifest,icons}` | A |
| `server/**` and `client/src/features/{review,doctor,booking,notifications,elderly}`, `client/src/services/aiClient.js`, `client/src/i18n/**` | B |
| `client/src/engine/**`, `client/src/features/{safety,schedule}`, `data/**`, `client/public/data/**`, `ai-service/app/duplicates/**`, `docs/TEST_SCENARIOS.md` | C |
| `ai-service/app/{ocr,matching,parsing}`, `ai-service/app/{main.py,schemas.py}`, `ai-service/{training,models,tests}`, `client/src/features/visuals3d/**` | D |

Person A creates the first version of all folders and shared contracts. Files in later owners' folders should carry `@owner A`, `@author A`, and `@nextOwner` until that owner takes them over.
