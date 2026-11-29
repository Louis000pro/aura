"use client";

/* ════════════════════════════════════════════════════════════════════
   LE POINT DU MATIN (GO de Louis, 2026-11-29)

   Trois questions sur l'accueil, une à la fois (le sommeil, le corps,
   l'énergie), puis le verdict de Nora ou de Sasha dans une feuille du bas :
   la forme du jour, ce qui est proposé pour la séance, « Autre chose
   aujourd'hui ? », et le mot du jour choisi par les réponses.

   ⚠️ RIEN NE CHANGE SANS UN TOUCHER. Le verdict propose ; la séance ne
   change que par les situations existantes (énergie, matériel, gêne),
   déclarées pour aujourd'hui seulement quand on accepte.

   ⚠️ LES BOOSTERS RESTENT POUR L'INSTANT (Louis, 2026-11-29) : le point
   du matin s'ajoute, il ne remplace encore rien.

   La règle vit dans `lib/pointDuMatin.ts`, les phrases dans `guides.ts`
   (`POINT_MATIN`), la base dans `lib/pointDuMatinBase.ts`.
   ════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { VisageGuide } from "@/components/AssistantMark";
import FeuilleBas from "@/components/semaine/FeuilleBas";
import Silhouette from "@/components/situations/Silhouette";
import ExerciseThumb from "@/components/seance/ExerciseThumb";
import { useAuth } from "@/context/AuthContext";
import { useGestesAssistant } from "@/context/AssistantContext";
import { useGuideActif } from "@/context/GuideContext";
import type { Journee } from "@/hooks/useJournee";
import { poserBrouillonGuide } from "@/lib/brouillonGuide";
import { estimerMinutes, itemDExercice } from "@/lib/dureeLibre";
import { POINT_MATIN, typoMatin } from "@/lib/guides";
import { contexteDe, todayYmd } from "@/lib/planning";
import { modeleDeLEtape } from "@/lib/prescription";
import { decaler } from "@/lib/projection";
import {
  LIBELLE_FORME, cleVerdict, conseillerConsulter, forme as formeDe, motDuMatin, phraseSuivi, phraseVerdict,
  proposerRetour, type CaseDuJour, type Corps, type Forme, type Reponses, type Suivi,
} from "@/lib/pointDuMatin";
import { EVT_CASES, crediterMatin, ecrireCase, lireCases } from "@/lib/pointDuMatinBase";
import { planRemplacement, type LieuGene } from "@/lib/remplacementGene";
import {
  deGenre, effetGene, pausesDecidees, situationsDuJour, type SeancePourGene, type ReglagesSituation,
} from "@/lib/situations";
import { arreterSituation, creerSituation, modifierSituation } from "@/lib/situationsBase";
import ValeurChangee from "./ValeurChangee";
import styles from "./PointDuMatin.module.css";

type Choix = { label: string; valeur: number | Corps | Suivi };
const Q_SOMMEIL: Choix[] = [{ label: "Bien", valeur: 2 }, { label: "Moyen", valeur: 1 }, { label: "Mal", valeur: 0 }];
const Q_CORPS: Choix[] = [{ label: "Frais", valeur: "bien" }, { label: "Courbatures", valeur: "courbatures" }, { label: "Une gêne", valeur: "gene" }];
const Q_SUIVI: Choix[] = [{ label: "Mieux", valeur: "mieux" }, { label: "Pareil", valeur: "pareil" }, { label: "Pire", valeur: "pire" }];
const Q_ENERGIE: Choix[] = [{ label: "Au top", valeur: 2 }, { label: "Normale", valeur: 1 }, { label: "À plat", valeur: 0 }];

const clePlusTard = (id: string) => `vaiiya_matin_plus_tard_${id}`;
const cleDernierePhrase = (id: string) => `vaiiya_matin_phrase_${id}`;

export default function PointDuMatin({ j, onCourt }: { j: Journee; onCourt?: () => void }) {
  const { user } = useAuth();
  const { guide } = useGuideActif();
  const { open: ouvrirAssistant } = useGestesAssistant();
  const reduce = useReducedMotion();
  const userId = user?.id ?? null;
  const jour = todayYmd();

  const [cases, setCases] = useState<CaseDuJour[] | null>(null);
  /* « Plus tard » vaut pour aujourd'hui seulement. Rien ne s'affiche avant
     la lecture des cases, donc lire l'appareil ici ne décale aucun rendu. */
  const [plusTardLe, setPlusTardLe] = useState<string | null>(() => {
    if (typeof window === "undefined" || !user?.id) return null;
    try { return localStorage.getItem(clePlusTard(user.id)); } catch { return null; }
  });
  const plusTard = plusTardLe === jour;
  const [etape, setEtape] = useState(0);
  const [rep, setRep] = useState<Partial<Reponses>>({});
  const [feuille, setFeuille] = useState<"verdict" | "gene" | null>(null);
  const [gain, setGain] = useState(false);

  const relire = useCallback(() => {
    if (!userId) return;
    void lireCases(userId, decaler(jour, -35)).then((c) => { if (c) setCases(c); });
  }, [userId, jour]);

  useEffect(() => {
    if (!userId) return;
    relire();
    window.addEventListener(EVT_CASES, relire);
    return () => window.removeEventListener(EVT_CASES, relire);
  }, [userId, jour, relire]);

  const aujourdhui = cases?.find((c) => c.jour === jour) ?? null;
  const fait = !!aujourdhui?.forme;

  /* Une gêne en cours depuis avant aujourd'hui : la deuxième question
     devient son suivi. */
  const geneEnCours = useMemo(() => {
    const g = deGenre(situationsDuJour(j.situations ?? [], jour), "gene");
    return g && g.debut < jour ? g : null;
  }, [j.situations, jour]);

  if (!userId || cases === null || j.etat === "loading") return null;
  if (!fait && plusTard) return null;

  const questions: { titre: string; choix: Choix[]; cle: keyof Reponses; zone?: string }[] = [
    { titre: POINT_MATIN.questions.sommeil, choix: Q_SOMMEIL, cle: "sommeil" },
    geneEnCours
      ? { titre: POINT_MATIN.questions.suivi, choix: Q_SUIVI, cle: "suivi", zone: geneEnCours.reglages.zones.join(", ") }
      : { titre: POINT_MATIN.questions.corps, choix: Q_CORPS, cle: "corps" },
    { titre: POINT_MATIN.questions.energie, choix: Q_ENERGIE, cle: "energie" },
  ];

  const repondre = async (cle: keyof Reponses, valeur: Choix["valeur"]) => {
    const suite = { ...rep, [cle]: valeur } as Partial<Reponses>;
    setRep(suite);
    if (etape < 2) { setEtape(etape + 1); return; }
    const r: Reponses = { sommeil: suite.sommeil ?? 1, corps: suite.corps ?? null, suivi: suite.suivi ?? null, energie: suite.energie ?? 1 };
    const f = formeDe(r);
    const ecrite = await ecrireCase(userId, jour, {
      sommeil: r.sommeil, corps: r.corps ?? (r.suivi ? "gene" : null), energie: r.energie, forme: f, suivi: r.suivi,
      zones: r.suivi && geneEnCours ? geneEnCours.reglages.zones : null,
    });
    if (ecrite) setCases((p) => [...(p ?? []).filter((c) => c.jour !== jour), ecrite]);
    void crediterMatin().then((ok) => { if (ok) setGain(true); });
    setFeuille(r.corps === "gene" ? "gene" : "verdict");
  };

  const plusTardAujourdhui = () => {
    try { localStorage.setItem(clePlusTard(userId), jour); } catch { /* */ }
    setPlusTardLe(jour);
  };

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {fait && aujourdhui ? (
          <motion.button
            key="replie"
            type="button"
            className={styles.replie}
            onClick={() => setFeuille("verdict")}
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className={styles.point} data-forme={aujourdhui.forme} aria-hidden="true" />
            <span className={styles.replieTxt}>
              <b>{LIBELLE_FORME[aujourdhui.forme as Forme]}</b>
              <span>Ton point du matin{gain ? " · +5 EXP" : ""}</span>
            </span>
            <ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
          </motion.button>
        ) : (
          <motion.section
            key="questions"
            className={styles.carte}
            aria-label="Le point du matin"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className={styles.tete}>
              <VisageGuide guide={guide} etat="listen" size={34} />
              <div className={styles.teteTxt}>
                <span className={styles.sur}>Le point du matin · {etape + 1} sur 3</span>
                <span className={styles.question}>{typoMatin(questions[etape].titre)}</span>
                {questions[etape].zone && <span className={styles.zone}>{questions[etape].zone}</span>}
              </div>
            </div>
            <div className={styles.reponses}>
              {questions[etape].choix.map((c) => (
                <button key={c.label} type="button" className={styles.reponse}
                  onClick={() => void repondre(questions[etape].cle, c.valeur)}>
                  {c.label}
                </button>
              ))}
            </div>
            <div className={styles.pied}>
              <span className={styles.barres} aria-hidden="true">
                {[0, 1, 2].map((i) => <i key={i} data-on={i <= etape ? "" : undefined} />)}
              </span>
              <button type="button" className={styles.plusTard} onClick={plusTardAujourdhui}>Plus tard</button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {feuille && aujourdhui && (
          <FeuilleBas onClose={() => setFeuille(null)} niveau={120}>
            {feuille === "gene" ? (
              <EtapeGene j={j} userId={userId} jour={jour} guide={guide}
                onFini={() => setFeuille("verdict")} />
            ) : (
              <Verdict j={j} userId={userId} jour={jour} guide={guide} cas={aujourdhui} cases={cases}
                geneEnCours={geneEnCours} gain={gain} onCourt={onCourt}
                onParler={(phrase) => { setFeuille(null); poserBrouillonGuide(phrase); ouvrirAssistant(); }}
                onFermer={() => setFeuille(null)} />
            )}
          </FeuilleBas>
        )}
      </AnimatePresence>
    </>
  );
}

/* ── Le verdict ─────────────────────────────────────────────────────── */

function Verdict({ j, userId, jour, guide, cas, cases, geneEnCours, gain, onCourt, onParler, onFermer }: {
  j: Journee; userId: string; jour: string; guide: ReturnType<typeof useGuideActif>["guide"];
  cas: CaseDuJour; cases: CaseDuJour[]; geneEnCours: ReturnType<typeof deGenre<"gene">>;
  gain: boolean; onCourt?: () => void; onParler: (phrase: string) => void; onFermer: () => void;
}) {
  const r: Reponses = { sommeil: cas.sommeil ?? 1, corps: cas.suivi ? null : cas.corps, suivi: cas.suivi, energie: cas.energie ?? 1 };
  const f = cas.forme ?? formeDe(r);
  const seance = j.aLancer;
  const cle = cleVerdict(r, f, !!seance);
  /* Jamais la même phrase deux matins de suite. */
  const [phrase] = useState(() => {
    let evite: string | null = null;
    try { evite = localStorage.getItem(cleDernierePhrase(userId)); } catch { /* */ }
    const p = phraseVerdict(cle, jour, evite?.startsWith(jour) ? null : evite?.slice(11) ?? null);
    try { localStorage.setItem(cleDernierePhrase(userId), `${jour} ${p}`); } catch { /* */ }
    return p;
  });
  const suivi = cas.suivi ? phraseSuivi(cas.suivi, jour) : null;
  const retour = !!geneEnCours && proposerRetour(cases);
  const consulter = !!geneEnCours && conseillerConsulter(cases);
  const mot = motDuMatin(r, f, jour);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(cas.choix ? messageChoix(cas.choix) : null);
  const [materiel, setMateriel] = useState(false);

  const minutes = j.dureeMin;
  const minutesLegeres = seance ? estimerMinutes(seance.exercices.map((e) => itemDExercice({ ...e, sets: Math.max(1, e.sets - 1) }))) : null;

  const noter = async (choix: string, m: string) => {
    await ecrireCase(userId, jour, { choix });
    setMessage(m);
  };

  const alleger = async () => {
    setEnvoi(true);
    const res = await creerSituation(userId, { debut: jour, fin: jour, reglages: { genre: "energie", mode: "leger" } });
    setEnvoi(false);
    if (!res.ok && res.raison !== "chevauche") { setMessage("Ça n’a pas pris, réessaie dans un instant."); return; }
    await noter("allege", messageChoix("allege"));
  };
  const decaler1 = async () => {
    if (j.etat === "etape") {
      const ok = await j.daterEtape(decaler(jour, 1));
      if (ok) await noter("decale", messageChoix("decale"));
      else setMessage("Ça n’a pas pris, réessaie dans un instant.");
      return;
    }
    await ecrireCase(userId, jour, { choix: "decale" });
    onParler("Décale ma séance d’aujourd’hui à demain");
  };
  const sansMateriel = async (lieu: "poids" | "halteres") => {
    setEnvoi(true);
    const res = await creerSituation(userId, { debut: jour, fin: jour, reglages: { genre: "materiel", lieu } });
    setEnvoi(false);
    setMateriel(false);
    if (!res.ok && res.raison !== "chevauche") { setMessage("Ça n’a pas pris, réessaie dans un instant."); return; }
    await noter("materiel", lieu === "halteres" ? "Ta séance se fait aux haltères aujourd’hui." : "Ta séance se fait sans matériel aujourd’hui.");
  };
  const reprendre = async () => {
    if (!geneEnCours) return;
    setEnvoi(true);
    const ok = await arreterSituation(userId, geneEnCours, jour);
    setEnvoi(false);
    setMessage(ok ? "Tes mouvements habituels reviennent." : "Ça n’a pas pris, réessaie dans un instant.");
  };

  return (
    <div className={styles.feuille}>
      <div className={styles.verdictTete}>
        <VisageGuide guide={guide} etat={f === "pleine" ? "encourage" : "explain"} size={46} />
        <div>
          <span className={styles.sur}>Forme du jour{gain ? " · +5 EXP" : ""}</span>
          <h2 className={styles.forme} data-forme={f}>{LIBELLE_FORME[f]}</h2>
        </div>
      </div>
      <p className={styles.bulle}>{phrase}</p>
      {suivi && <p className={styles.bulle}>{suivi}</p>}

      {retour && (
        <div className={styles.carteSeance}>
          <p className={styles.texte}>{typoMatin(POINT_MATIN.suivi.retour)}</p>
          <div className={styles.boutons}>
            <button type="button" className={styles.action} disabled={envoi} onClick={() => void reprendre()}>Reprendre mes mouvements</button>
          </div>
        </div>
      )}
      {consulter && <p className={styles.alerte}>{typoMatin(POINT_MATIN.suivi.consulter)}</p>}

      {seance && f === "petite" && !cas.choix && (
        <div className={styles.carteSeance}>
          <div className={styles.ligneSeance}>
            <div>
              <b>{seance.titre}, version légère</b>
              <span className={styles.mini}>Une série de moins partout.</span>
            </div>
            {minutes && minutesLegeres && minutesLegeres < minutes && (
              <ValeurChangee neuf={`${minutesLegeres} min`} ancien={`${minutes} min`} />
            )}
          </div>
        </div>
      )}
      {seance && f !== "petite" && !cas.choix && (
        <div className={styles.carteSeance}>
          <div className={styles.ligneSeance}>
            <div><b>{seance.titre}</b><span className={styles.mini}>Telle quelle.</span></div>
            {minutes && <span className="vy-nombre" style={{ fontSize: 20, fontWeight: 800, whiteSpace: "nowrap", color: "var(--text-0)" }}>{minutes} min</span>}
          </div>
        </div>
      )}

      {message && <p className={styles.confirme}>{message}</p>}

      {seance && !cas.choix && (
        <div className={styles.autre}>
          <span className={styles.mini}>Autre chose aujourd’hui ?</span>
          <div className={styles.chips}>
            {onCourt && <button type="button" onClick={() => { void ecrireCase(userId, jour, { choix: "court" }); onFermer(); onCourt(); }}>Peu de temps</button>}
            <button type="button" onClick={() => setMateriel((v) => !v)}>Pas mon matériel</button>
            <button type="button" onClick={() => onParler(`Ce matin : ${LIBELLE_FORME[f].toLowerCase()}. `)}>✦ En parler</button>
          </div>
          {materiel && (
            <div className={styles.chips}>
              <button type="button" disabled={envoi} onClick={() => void sansMateriel("poids")}>Sans matériel</button>
              <button type="button" disabled={envoi} onClick={() => void sansMateriel("halteres")}>Avec des haltères</button>
            </div>
          )}
        </div>
      )}

      <div className={styles.motDuJour}>
        <span className={styles.sur}>Le mot du jour</span>
        <p>{mot}</p>
      </div>

      <div className={styles.boutons}>
        {seance && f === "petite" && !cas.choix ? (
          <>
            <button type="button" className={styles.action} disabled={envoi} onClick={() => void alleger()}>D’accord, on allège</button>
            <div className={styles.secondaires}>
              <button type="button" onClick={() => { void noter("garde", messageChoix("garde")); }}>Garder la séance</button>
              <button type="button" onClick={() => void decaler1()}>Décaler à demain</button>
            </div>
          </>
        ) : (
          <button type="button" className={styles.action} onClick={onFermer}>D’accord</button>
        )}
      </div>
    </div>
  );
}

function messageChoix(choix: string): string {
  switch (choix) {
    case "allege": return "C’est noté : une série de moins partout aujourd’hui.";
    case "garde": return "On garde la séance prévue.";
    case "decale": return "Ta séance passe à demain.";
    case "court": return "Tu as choisi une version plus courte.";
    case "materiel": return "Ta séance s’adapte à ton matériel aujourd’hui.";
    case "remplace": return "Les mouvements qui sollicitent ta gêne sont remplacés.";
    case "retire": return "Les mouvements qui sollicitent ta gêne sont retirés.";
    default: return "C’est noté.";
  }
}

/* ── Une gêne : montrer l'endroit, puis remplacer ou retirer ───────── */

function EtapeGene({ j, userId, jour, guide, onFini }: {
  j: Journee; userId: string; jour: string; guide: ReturnType<typeof useGuideActif>["guide"]; onFini: () => void;
}) {
  const [zones, setZones] = useState<Set<string>>(new Set());
  const [remplacer, setRemplacer] = useState(true);
  const [plusieurs, setPlusieurs] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const lieu: LieuGene = (j.gen?.ctx as LieuGene | undefined) ?? "poids";
  const seance = j.aLancer;
  const plan = useMemo(() => seance && zones.size
    ? planRemplacement(seance.exercices.map((e) => e.name), [...zones], lieu, remplacer)
    : null, [seance, zones, lieu, remplacer]);

  /* Les séances du programme, pour la règle des pauses (une séance qui
     garde moins de la moitié de ses mouvements se met en pause). */
  const [seances, setSeances] = useState<SeancePourGene[] | null>(null);
  useEffect(() => {
    if (!j.programme || !j.gen) return;
    let vivant = true;
    const ctx = contexteDe(j.gen);
    const tri = [...j.programme.cycle].sort((a, b) => a.position - b.position);
    Promise.all(tri.map((e) => modeleDeLEtape({ id: e.id, nom: e.nom }, ctx)))
      .then((ms) => { if (vivant) setSeances(tri.map((e, i) => ({ id: e.id, nom: e.nom, exercices: (ms[i]?.lignes ?? []).map((l) => l.exercice_nom) }))); })
      .catch(() => { if (vivant) setSeances([]); });
    return () => { vivant = false; };
  }, [j.programme, j.gen]);

  const bascule = (z: string) => setZones((p) => { const n = new Set(p); if (n.has(z)) n.delete(z); else n.add(z); return n; });
  const minutesAvant = j.dureeMin;
  const minutesApres = seance && plan
    ? estimerMinutes(seance.exercices.filter((e) => plan.gardes.includes(e.name) || plan.lignes.some((l) => l.avant === e.name && l.apres)).map(itemDExercice))
    : null;

  const valider = async () => {
    if (!zones.size) { setErreur("Touche d’abord l’endroit qui te gêne."); return; }
    setEnvoi(true); setErreur(null);
    const fin = plusieurs ? decaler(jour, 2) : jour;
    const ecrire = async (mode: "remplacer" | "eviter") => {
      const base: Extract<ReglagesSituation, { genre: "gene" }> = { genre: "gene", zones: [...zones], mode };
      const effet = seances ? effetGene(seances, base, lieu) : null;
      const reglages = { ...base, pauses: effet ? pausesDecidees(effet) : {} };
      const existante = deGenre(situationsDuJour(j.situations ?? [], jour), "gene");
      return existante
        ? modifierSituation(userId, existante.id, { debut: existante.debut, fin: fin > existante.fin ? fin : existante.fin, reglages: { ...reglages, zones: [...new Set([...existante.reglages.zones, ...zones])] } })
        : creerSituation(userId, { debut: jour, fin, reglages });
    };
    let res = await ecrire(remplacer ? "remplacer" : "eviter");
    let note = false;
    /* Tant que la base ne connaît pas encore « remplacer », on retire, et on le dit. */
    if (!res.ok && remplacer && res.raison === "echec") {
      res = await ecrire("eviter");
      note = res.ok;
    }
    if (!res.ok) { setEnvoi(false); setErreur("Ça n’a pas pris, réessaie dans un instant."); return; }
    await ecrireCase(userId, jour, { zones: [...zones], choix: remplacer && !note ? "remplace" : "retire" });
    setEnvoi(false);
    onFini();
  };

  return (
    <div className={styles.feuille}>
      <div className={styles.verdictTete}>
        <VisageGuide guide={guide} etat="listen" size={40} />
        <h2 className={styles.titreGene}>Où est la gêne ?</h2>
      </div>
      <p className={styles.bulle}>{typoMatin(POINT_MATIN.verdict.gene[0])}</p>
      <div className={styles.silhouette}><Silhouette choisies={zones} onBascule={bascule} /></div>
      {zones.size > 0 && <p className={styles.zonesChoisies}>{[...zones].join(", ")}</p>}

      <div className={styles.options}>
        <button type="button" className={styles.option} data-on={remplacer ? "" : undefined} onClick={() => setRemplacer(true)}>
          <b>Remplacer</b><span>Par des mouvements qui ne sollicitent pas l’endroit</span>
        </button>
        <button type="button" className={styles.option} data-on={!remplacer ? "" : undefined} onClick={() => setRemplacer(false)}>
          <b>Retirer</b><span>On enlève ce qui sollicite l’endroit</span>
        </button>
      </div>
      <div className={styles.seg}>
        <button type="button" data-on={!plusieurs ? "" : undefined} onClick={() => setPlusieurs(false)}>Aujourd’hui</button>
        <button type="button" data-on={plusieurs ? "" : undefined} onClick={() => setPlusieurs(true)}>Quelques jours</button>
      </div>

      {plan && seance && plan.lignes.length > 0 && (
        <div className={styles.carteSeance}>
          <div className={styles.ligneSeance}>
            <b>{seance.titre}</b>
            {minutesAvant && minutesApres && minutesApres !== minutesAvant && (
              <ValeurChangee neuf={`${minutesApres} min`} ancien={`${minutesAvant} min`} />
            )}
          </div>
          {plan.lignes.map((l) => (
            <div key={l.avant} className={styles.mvt}>
              <ExerciseThumb name={l.apres ?? l.avant} size={40} />
              <div className={styles.mvtTxt}>
                {l.apres ? <b>{l.apres}</b> : <b>Retiré</b>}
                <s>{l.avant}</s>
              </div>
            </div>
          ))}
          {plan.lignes.some((l) => !l.apres) && remplacer && (
            <p className={styles.mini}>Rien ne fait le même travail sans solliciter l’endroit : ce mouvement est retiré.</p>
          )}
          {plan.reste * 2 < seance.exercices.length && (
            <p className={styles.mini}>Il reste {plan.reste} exercice{plan.reste > 1 ? "s" : ""} sur {seance.exercices.length} : la séance passe après les autres.</p>
          )}
        </div>
      )}
      {plan && seance && plan.lignes.length === 0 && (
        <p className={styles.mini}>Aucun mouvement de ta séance ne sollicite cet endroit : elle reste telle quelle.</p>
      )}

      <p className={styles.alerte}>Si la douleur est forte ou dure, montre-la à un professionnel de santé.</p>
      {erreur && <p className={styles.confirme}>{erreur}</p>}
      <div className={styles.boutons}>
        <button type="button" className={styles.action} disabled={envoi} onClick={() => void valider()}>
          {remplacer ? "Remplacer" : "Retirer"} {plusieurs ? "pour trois jours" : "aujourd’hui"}
        </button>
        <div className={styles.secondaires}>
          <button type="button" onClick={onFini}>Pas de changement</button>
        </div>
      </div>
    </div>
  );
}

