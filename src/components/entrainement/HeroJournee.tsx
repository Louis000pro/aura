"use client";

/* ════════════════════════════════════════════════════════════════════
   V7A · LE HÉROS DE LA JOURNÉE, MONTÉ SUR L'ACCUEIL.

   Il assemble les trois pièces et n'en décide aucune : `useJournee` dit
   ce qu'il y a à montrer, `TodayHero` le montre, `terminerSeance`
   referme ce que la séance referme.

   ⚠️ LES ACTIONS SECONDAIRES PARTENT VERS ENTRAÎNEMENT, ET C'EST VOULU.
   « Organiser », « J'ai envie de bouger » et « Lui donner un jour »
   ouvrent des feuilles qui vivent dans l'écran Entraînement, avec la
   semaine et le catalogue qu'elles manipulent. Les dupliquer sur
   l'accueil ferait deux « Organiser » à tenir d'accord ; on y va, et
   `?ouvrir=` dit laquelle ouvrir. L'action PRINCIPALE, elle, ne quitte
   jamais l'accueil : lancer sa séance depuis l'écran où l'on arrive est
   tout l'intérêt du déplacement.

   « Décaler » et « Remplacer » parlent au Guide, qui est global : ils
   marchent ici exactement comme sur Entraînement.
   ════════════════════════════════════════════════════════════════════ */

import PoigneeFeuille, { PanneauFeuille } from "@/components/PoigneeFeuille";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useGestesAssistant } from "@/context/AssistantContext";
import { useAuth } from "@/context/AuthContext";
import { lockBodyModal } from "@/lib/bodyModal";
import { useJournee } from "@/hooks/useJournee";
import { dayTitle, hasSeance, todayYmd } from "@/lib/planning";
import BandeSemaine from "@/components/parcours/BandeSemaine";
import type { VueParcours } from "@/components/parcours/ParcoursEcrans";
import ChoixJour from "./ChoixJour";
import TodayHero from "./TodayHero";
import VersionCourteSheet from "./VersionCourteSheet";
import PointDuMatin from "@/components/matin/PointDuMatin";
import { raisonRelais } from "@/lib/relaisGene";

/* Les écrans d'un programme (semaine, test, fin, fiche) ne se téléchargent
   que quand on en ouvre un : l'accueil reste léger. */
const ParcoursEcrans = dynamic(() => import("@/components/parcours/ParcoursEcrans"), { ssr: false });

export default function HeroJournee({ onPret }: {
  /** L'accueil attend ce signal pour se montrer d'un seul bloc. */
  onPret?: () => void;
} = {}) {
  const router = useRouter();
  const { open: openAssistant } = useGestesAssistant();
  const { user } = useAuth();
  const j = useJournee();
  /* LES PROGRAMMES · l'écran du programme ouvert, s'il y en a un. */
  const [vueParcours, setVueParcours] = useState<VueParcours>(null);
  useEffect(() => { if (j.etat !== "loading") onPret?.(); }, [j.etat, onPret]);
  /* « Lui donner un jour » : le seul geste du héros qui écrit. */
  const [quand, setQuand] = useState(false);
  /* R8 · « J'ai moins de temps ». */
  const [court, setCourt] = useState(false);
  /* ⚠️ UNE FEUILLE DU BAS QUI RECOPIE LA COQUILLE DOIT AUSSI
     RECOPIER LE VERROU, et c'est la leçon déjà payée sur l'écran
     d'adaptation en V8 : sans lui, la barre de navigation reste
     montée sous le voile, visible en transparence derrière le flou,
     et le fond continue de défiler pendant qu'on choisit un jour.
     Le verrou compte ses références, donc il cohabite avec le tunnel
     qu'on lance juste après. */
  useEffect(() => (quand ? lockBodyModal() : undefined), [quand]);

  /* ⚠️ V8 · « adaptation » REJOINT LES DEUX AUTRES, ET POUR LA MÊME
     RAISON QU'ELLES. L'écran qui déclare et arrête une adaptation vit
     dans Entraînement, avec le programme et la semaine qu'il regarde :
     en monter un second sur l'accueil, ce serait deux écrans à tenir
     d'accord. L'accueil dit qu'une adaptation est en cours, il n'est pas
     l'endroit où on la gère. */
  const ouvrir = (feuille: "organiser" | "improviser" | "adaptation") =>
    router.push(`/progression?ouvrir=${feuille}`);

  /* ⚠️ IL NE RENVOIE PLUS VERS « ORGANISER », ET C'ÉTAIT UN CUL-DE-SAC.
     Le bouton promettait de donner un jour à l'étape et ouvrait le
     planificateur de la semaine, qui ne sait pas dater une étape : on en
     ressortait avec une séance ordinaire, sans lien vers le programme.
     On la faisait, elle passait « faite », le cycle n'avançait pas, et
     le héros reproposait la même étape le lendemain. Il ouvre désormais
     le choix du jour, et `daterEtape` écrit l'intention AVEC son étape. */
  const donnerUnJour = j.etat === "etape" ? () => setQuand(true) : () => ouvrir("organiser");

  return (
    <section>
      {/* Le point du matin (GO du 2026-11-29) : trois questions avant la
          séance, puis le verdict. Il s'ajoute aux boosters, il ne les
          remplace pas encore. */}
      <PointDuMatin j={j} onCourt={j.aLancer ? () => setCourt(true) : undefined} />
      <TodayHero
        state={j.etat}
        day={j.jour}
        etape={j.etape}
        reserveLe={j.reserveLe}
        prevuLe={j.prevuLe}
        attendait={j.attendait}
        indisponible={j.indisponible}
        onRetry={j.recharger}
        nbExos={j.nbExos}
        rythme={j.rythme}
        nextLabel={j.nextLabel}
        doneStats={j.doneStats}
        adaptationJusquau={j.adaptationJusquau}
        onStart={j.lancerAujourdhui}
        /* « Refaire la séance » relance ce qui vient d'être fait, jamais
           ce qui vient après : deux questions différentes, deux chemins. */
        onRedo={j.refaire}
        onDeuxieme={() => router.push("/progression?vue=catalogue")}
        onImprovise={() => ouvrir("improviser")}
        onOrganise={donnerUnJour}
        onShift={() => openAssistant("Décale ma séance d’aujourd’hui à un autre jour")}
        onReplace={() => openAssistant("Remplace ma séance d’aujourd’hui par autre chose")}
        onAdaptation={() => ouvrir("adaptation")}
        recouvrement={j.recouvrement}
        onLeger={j.lancerAllege}
        dureeMin={j.dureeMin}
        onCourt={j.aLancer ? () => setCourt(true) : undefined}
        parcours={j.parcours}
        onTest={() => setVueParcours({ genre: "test" })}
        onSemaineParcours={() => setVueParcours({ genre: "semaine" })}
      />

      {/* LES PROGRAMMES · « Ta semaine 2 », sous le héros. */}
      {j.parcours && (j.etat === "parcours" || j.etat === "done") && (
        <BandeSemaine parcours={j.parcours} aujourdhui={todayYmd()} onOuvrir={() => setVueParcours({ genre: "semaine" })} />
      )}
      {vueParcours && (
        <ParcoursEcrans vue={vueParcours} onVue={setVueParcours} j={j}
          premium={!!(user?.is_premium || user?.is_admin)} onPremium={() => router.push("/premium")} />
      )}

      {/* ⚠️ CE QUI VIENT EN PLUS AUJOURD'HUI (V6b). Le héros ne montre
          qu'une séance, et c'est très bien : il répond à « je fais quoi
          maintenant ». Mais une seconde intention existe en base, donc
          elle doit exister à l'écran, sinon on l'a écrite pour rien. Une
          ligne, lançable, sous le héros : la mise en scène d'une journée
          chargée est un travail de composition, et c'est V7B. */}
      {/* La séance de relais (2026-12-04) : la séance du cycle reviendrait
          deux jours de suite à cause d'une gêne, donc aujourd'hui le
          planning propose autre chose. Une ligne, comme « En plus ». */}
      {j.relaisDuJour && j.etat !== "done" && j.etat !== "loading" && (
        <button onClick={j.lancerRelais}
          className="w-full flex items-center gap-2 py-1.5 text-left border-none bg-transparent"
          style={{ marginTop: 10, cursor: "pointer" }}>
          <span className="vy-label flex-shrink-0" style={{ color: "var(--text-3)" }}>Aujourd’hui</span>
          <span className="flex-1 min-w-0 text-[13px] font-semibold truncate" style={{ color: "var(--text-2)" }}>
            {j.relaisDuJour.titre} · {raisonRelais(j.relaisDuJour)}
          </span>
          <span className="text-[11px] font-bold flex-shrink-0" style={{ color: "var(--exp-encre)" }}>Commencer</span>
        </button>
      )}

      {j.extras.length > 0 && (
        <div style={{ marginTop: 10 }}>
          {j.extras.map((extra) => (
            <button key={extra.id ?? extra.title}
              onClick={() => j.lancerIntention(extra)}
              disabled={!hasSeance(extra)}
              className="w-full flex items-center gap-2 py-1.5 text-left border-none bg-transparent"
              style={{ cursor: hasSeance(extra) ? "pointer" : "default" }}>
              <span className="vy-label flex-shrink-0" style={{ color: "var(--text-3)" }}>En plus</span>
              <span className="flex-1 min-w-0 text-[13px] font-semibold truncate" style={{ color: "var(--text-2)" }}>
                {dayTitle(extra)}
              </span>
              {hasSeance(extra) && (
                <span className="text-[11px] font-bold flex-shrink-0"
                  style={{ color: extra.status === "done" ? "var(--teal-encre)" : "var(--exp-encre)" }}>
                  {extra.status === "done" ? "Faite ✓" : "Commencer"}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {court && j.aLancer && (
          <VersionCourteSheet
            titre={j.aLancer.titre}
            exercices={j.aLancer.exercices}
            onClose={() => setCourt(false)}
            onLancer={(m) => { setCourt(false); j.lancerCourt(m); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {quand && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] flex items-end md:items-center justify-center md:px-4"
            style={{ background: "rgba(12,8,22,.6)" }}
            onClick={(e) => { if (e.target === e.currentTarget) setQuand(false); }}
          >
            <PanneauFeuille
              onFermer={() => setQuand(false)}
              className="vy-verre-epais w-full max-w-lg rounded-t-[var(--r-feuille)] md:rounded-[var(--r-feuille)] overflow-hidden"
              style={{
                paddingBottom: "env(safe-area-inset-bottom)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <PoigneeFeuille onFermer={() => setQuand(false)} className="md:hidden" />
              <div className="flex items-center gap-3 px-5 pt-2 pb-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-bold leading-tight truncate" style={{ color: "var(--text-1)" }}>
                    Quel jour&nbsp;?
                  </p>
                  <p className="text-[11px] font-medium mt-1" style={{ color: "var(--text-3)" }}>
                    {j.etape?.nom} · {j.reserveLe ? `posée ${j.reserveLe}` : "ta prochaine étape"}
                  </p>
                </div>
                <motion.button whileTap={{ scale: 0.9 }} onClick={() => setQuand(false)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer flex-shrink-0 border-none"
                  style={{ background: "rgba(var(--tint-violet-rgb),0.7)" }} aria-label="Fermer">
                  <X size={14} strokeWidth={2} style={{ color: "var(--text-3)" }} />
                </motion.button>
              </div>
              <div aria-hidden className="h-px mx-5" style={{ background: "rgba(var(--accent-rgb),0.1)" }} />
              <div className="px-5 pt-2 pb-4">
                <ChoixJour onChoisir={(date) => {
                  setQuand(false);
                  void j.daterEtape(date);
                }} />
              </div>
            </PanneauFeuille>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
