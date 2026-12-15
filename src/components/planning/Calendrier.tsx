"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { Photo } from "@/components/entrainement/PhotoSeance";
import { resolveArt } from "@/lib/workoutArt";
import css from "./Calendrier.module.css";

type Carte = {
  titre: string;
  duree?: number;
  exercices?: number;
  fait?: boolean;
  note?: string;
  action?: string;
  ouvrir?: () => void;
};
export type JourCalendrier = {
  date: string;
  cartes: Carte[];
  vide: Carte;
  supplement?: ReactNode;
};

const jours = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const dateLocale = (date: string) => new Date(date + "T12:00:00");
const nomJour = (date: string) => dateLocale(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const plage = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });

function details(c: Carte) {
  return [c.duree ? c.duree + " min" : "", c.exercices ? c.exercices + (c.exercices === 1 ? " exercice" : " exercices") : ""].filter(Boolean).join(" · ");
}

export default function Calendrier({ semaines, aujourd, onListe }: {
  semaines: JourCalendrier[][];
  aujourd: string;
  onListe?: () => void;
}) {
  const [choix, choisir] = useState(aujourd);
  const index = Math.max(0, semaines.findIndex(s => s.some(j => j.date === choix)));
  const semaine = semaines[index];
  const jour = semaine.find(j => j.date === choix) ?? semaine.find(j => j.date === aujourd) ?? semaine[0];
  const suite = semaines.flat().find(j => j.date > jour.date && j.date >= aujourd && j.cartes.some(c => !c.fait));
  const prochaine = suite?.cartes.find(c => !c.fait);
  const cartes = jour.cartes.length ? jour.cartes : [jour.vide];

  return <section className={css.planning} aria-label="Calendrier des séances">
    <div className={css.semaine}>
      {semaines.length > 1 && <button aria-label="Semaine précédente" disabled={!index} onClick={() => choisir(aujourd)}><ChevronLeft size={19}/></button>}
      <h2>{plage.formatRange(dateLocale(semaine[0].date), dateLocale(semaine[6].date))}</h2>
      {semaines.length > 1 && <button aria-label="Semaine suivante" disabled={index === semaines.length-1} onClick={() => choisir(semaines[index+1][0].date)}><ChevronRight size={19}/></button>}
    </div>
    <div className={css.jours}>
      {semaine.map((j,i) => {
        const fait = j.cartes.some(c => c.fait);
        const etat = fait ? "Terminée" : j.cartes.length ? "Prévue" : j.vide.titre;
        return <button key={j.date} aria-label={nomJour(j.date) + ", " + etat}
          aria-pressed={jour.date === j.date} aria-current={j.date === aujourd ? "date" : undefined}
          onClick={() => choisir(j.date)}>
          {jours[i]}<strong>{Number(j.date.slice(-2))}</strong>
          <i style={{ background: fait ? "#20af91" : j.cartes.length ? "#a46bef" : "var(--text-3)" }}/>
        </button>;
      })}
    </div>
    <div aria-live="polite">
      {cartes.map((c,i) => {
        const img = jour.cartes.length ? resolveArt({title:c.titre}).img : "repos";
        return <article className={css.carte} key={jour.date+i}>
          <Photo img={img} prioritaire={i===0} sizes="(max-width: 680px) 100vw, 650px" style={{aspectRatio:"1.78",maxHeight:320}}>
            <span className={css.badge}>{jour.date === aujourd ? "Aujourd’hui" : nomJour(jour.date)}{c.fait && " · Terminée"}</span>
          </Photo>
          <div className={css.corps}>
            <h3>{c.titre}</h3>
            {details(c) && <p>{details(c)}</p>}
            {c.note && <p>{c.note}</p>}
            {c.ouvrir && <button className={css.action} onClick={c.ouvrir}>{c.action ?? "Voir la séance"} <ChevronRight size={17}/></button>}
          </div>
        </article>;
      })}
      {jour.supplement}
    </div>
    {suite && prochaine && <>
      <h3 className={css.titre}>Prochaine séance</h3>
      <button className={css.suite} onClick={() => choisir(suite.date)}>
        <Photo img={resolveArt({title:prochaine.titre}).img} style={{width:78,height:60,borderRadius:14,flexShrink:0}}/>
        <span><small>{nomJour(suite.date)}</small><b>{prochaine.titre}</b>{details(prochaine)}</span>
        <ChevronRight size={18}/>
      </button>
    </>}
    {onListe && <button className={css.liste} onClick={onListe}><List size={17}/>Afficher les deux semaines en liste</button>}
  </section>;
}
