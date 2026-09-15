"use client";

import { useState } from "react";

const NEW = "__new__";

/**
 * Choix de la catégorie dans la liste, avec la possibilité d'en créer une
 * nouvelle sans quitter la fiche produit.
 */
export function CategoryPicker({
  categories,
  value,
}: {
  categories: string[];
  value: string | null;
}) {
  const current = value ?? "";
  const known = current === "" || categories.includes(current);
  const [choice, setChoice] = useState(known ? current : NEW);

  return (
    <div>
      <label className="label" htmlFor="category">
        Catégorie
      </label>
      <select
        id="category"
        name="category"
        className="field"
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
      >
        <option value="">Sans catégorie</option>
        {categories.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
        <option value={NEW}>+ Nouvelle catégorie…</option>
      </select>
      {choice === NEW && (
        <input
          name="category_new"
          className="field mt-2"
          defaultValue={known ? "" : current}
          placeholder="Nom de la nouvelle catégorie"
          aria-label="Nom de la nouvelle catégorie"
        />
      )}
    </div>
  );
}
