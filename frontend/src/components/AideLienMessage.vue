<script setup>
// Aide illustrée : copier le lien ou l'identifiant d'un message (cahier des charges, « Déclarer un message suivi » ;
// architecture §18.8.6). Aucun état, aucun réseau. Les quatre schémas sont des SVG originaux dessinés ici :
// ni capture d'écran, ni élément repris de Discord, seulement une messagerie générique (bulles, menu, interrupteur).
// Couleurs : currentColor ou classes .svg-* de suivis.css (variables de la charte) ; aucun attribut style en ligne (CSP).
defineProps({
  // Ouverte par défaut (maquette suivis-mobile) ; l'écran peut la fournir repliée.
  ouverte: { type: Boolean, default: true },
})
</script>

<template>
  <details class="sub aide-lien" :open="ouverte">
    <summary>Comment copier le lien ou l’identifiant d’un message ?</summary>

    <p class="note wa limite">
      <span aria-hidden="true">⚠</span>
      <span><b>Une limite de Discord.</b> Seul un message envoyé par ce webhook peut être suivi. Un message écrit par une personne, par un bot ou par un autre webhook sera refusé.</span>
    </p>

    <section class="aide-bloc" aria-labelledby="aide-tel">
      <h3 id="aide-tel">📱 Sur téléphone : copier le lien</h3>
      <figure class="aide-fig">
        <svg viewBox="0 0 160 120" width="160" height="120" role="img"
          aria-label="Schéma : sur téléphone, un appui long sur le message fait apparaître un menu en bas de l’écran ; on touche « Copier le lien du message ».">
          <rect class="svg-trait svg-sf" x="52" y="4" width="56" height="112" rx="10" stroke-width="3" />
          <rect class="svg-doux" x="62" y="14" width="30" height="8" rx="4" />
          <rect class="svg-doux" x="62" y="26" width="36" height="5" rx="2.5" />
          <rect class="svg-trait svg-accs" x="62" y="38" width="38" height="20" rx="6" stroke-width="1.5" />
          <rect class="svg-acc" x="67" y="44" width="28" height="4" rx="2" />
          <rect class="svg-acc" x="67" y="51" width="18" height="4" rx="2" />
          <circle class="svg-toucher" cx="80" cy="50" r="13" />
          <rect class="svg-trait svg-sf" x="56" y="70" width="48" height="42" rx="7" stroke-width="1.5" />
          <rect class="svg-doux" x="62" y="77" width="30" height="5" rx="2.5" />
          <rect class="svg-acc" x="62" y="88" width="36" height="8" rx="3" />
          <rect class="svg-doux" x="62" y="101" width="24" height="5" rx="2.5" />
          <circle class="svg-acc" cx="30" cy="50" r="11" />
          <text class="svg-num" x="30" y="54.5" text-anchor="middle">1</text>
          <circle class="svg-acc" cx="130" cy="92" r="11" />
          <text class="svg-num" x="130" y="96.5" text-anchor="middle">2</text>
        </svg>
        <figcaption>① Appui long sur le message. ② Touchez « Copier le lien du message ».</figcaption>
      </figure>
      <ol class="steps">
        <li>Ouvrez Discord et allez dans le salon où le message a été publié.</li>
        <li>Gardez le doigt appuyé sur le message, jusqu’à ce qu’un menu s’ouvre en bas de l’écran.</li>
        <li>Touchez « Copier le lien du message ».</li>
        <li>Revenez sur ce site et collez le lien dans le champ « Lien ou identifiant du message ».</li>
      </ol>
    </section>

    <section class="aide-bloc" aria-labelledby="aide-pc">
      <h3 id="aide-pc">💻 Sur ordinateur : copier le lien</h3>
      <figure class="aide-fig">
        <svg viewBox="0 0 160 120" width="160" height="120" role="img"
          aria-label="Schéma : sur ordinateur, on survole le message et on clique sur les trois points, ou on fait un clic droit ; dans le menu, on choisit « Copier le lien du message ».">
          <rect class="svg-trait svg-sf" x="8" y="6" width="144" height="88" rx="7" stroke-width="3" />
          <rect class="svg-doux" x="18" y="16" width="22" height="5" rx="2.5" />
          <rect class="svg-doux" x="18" y="26" width="18" height="5" rx="2.5" />
          <rect class="svg-doux" x="18" y="36" width="20" height="5" rx="2.5" />
          <rect class="svg-trait svg-accs" x="46" y="26" width="98" height="22" rx="5" stroke-width="1.5" />
          <rect class="svg-acc" x="52" y="33" width="30" height="4" rx="2" />
          <rect class="svg-acc" x="52" y="40" width="22" height="4" rx="2" />
          <rect class="svg-trait svg-sf" x="104" y="19" width="38" height="14" rx="4" stroke-width="1.5" />
          <circle class="svg-point" cx="114" cy="26" r="2" />
          <circle class="svg-point" cx="123" cy="26" r="2" />
          <circle class="svg-point" cx="132" cy="26" r="2" />
          <rect class="svg-trait svg-sf" x="92" y="52" width="52" height="38" rx="5" stroke-width="1.5" />
          <rect class="svg-doux" x="98" y="58" width="34" height="5" rx="2.5" />
          <rect class="svg-acc" x="98" y="68" width="40" height="8" rx="3" />
          <rect class="svg-doux" x="98" y="80" width="26" height="5" rx="2.5" />
          <rect class="svg-doux" x="68" y="94" width="24" height="10" />
          <rect class="svg-doux" x="54" y="104" width="52" height="5" rx="2.5" />
          <circle class="svg-acc" cx="94" cy="28" r="11" />
          <text class="svg-num" x="94" y="32.5" text-anchor="middle">1</text>
          <circle class="svg-acc" cx="78" cy="72" r="11" />
          <text class="svg-num" x="78" y="76.5" text-anchor="middle">2</text>
        </svg>
        <figcaption>① Survolez le message, cliquez sur « ⋯ » (ou clic droit). ② Choisissez « Copier le lien du message ».</figcaption>
      </figure>
      <ol class="steps">
        <li>Ouvrez Discord et allez dans le salon où le message a été publié.</li>
        <li>Passez la souris sur le message : une petite barre apparaît à son bord. Cliquez sur « ⋯ ». Un clic droit sur le message ouvre le même menu.</li>
        <li>Choisissez « Copier le lien du message ».</li>
        <li>Revenez sur ce site et collez le lien (Ctrl + V, ou Cmd + V sur Mac) dans le champ « Lien ou identifiant du message ».</li>
      </ol>
    </section>

    <section class="aide-bloc" aria-labelledby="aide-id">
      <h3 id="aide-id">🔢 Copier l’identifiant seul (mode développeur)</h3>
      <figure class="aide-fig">
        <svg viewBox="0 0 200 120" width="200" height="120" role="img"
          aria-label="Schéma en deux temps : d’abord, dans les paramètres, on allume l’interrupteur « Mode développeur » ; ensuite, dans le menu du message, une nouvelle ligne « Copier l’identifiant du message » apparaît.">
          <rect class="svg-trait svg-sf" x="6" y="10" width="82" height="100" rx="8" stroke-width="2" />
          <rect class="svg-doux" x="14" y="20" width="40" height="6" rx="3" />
          <rect class="svg-doux" x="14" y="34" width="56" height="5" rx="2.5" />
          <rect class="svg-doux" x="14" y="46" width="48" height="5" rx="2.5" />
          <rect class="svg-trait svg-accs" x="12" y="62" width="70" height="26" rx="6" stroke-width="1.5" />
          <rect class="svg-acc" x="18" y="71" width="30" height="5" rx="2.5" />
          <rect class="svg-piste" x="54" y="69" width="22" height="12" rx="6" />
          <circle class="svg-bouton" cx="70" cy="75" r="4" />
          <path class="svg-fleche" d="M92 60 H108 M102 54 L108 60 L102 66" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          <rect class="svg-trait svg-sf" x="112" y="10" width="82" height="100" rx="8" stroke-width="2" />
          <rect class="svg-doux" x="120" y="20" width="50" height="6" rx="3" />
          <rect class="svg-doux" x="120" y="34" width="64" height="5" rx="2.5" />
          <rect class="svg-trait svg-accs" x="118" y="48" width="70" height="26" rx="6" stroke-width="1.5" />
          <rect class="svg-acc" x="124" y="54" width="56" height="5" rx="2.5" />
          <rect class="svg-point" x="124" y="63" width="38" height="5" rx="2.5" />
          <rect class="svg-doux" x="120" y="84" width="48" height="5" rx="2.5" />
          <rect class="svg-doux" x="120" y="95" width="34" height="5" rx="2.5" />
          <circle class="svg-acc" cx="76" cy="99" r="11" />
          <text class="svg-num" x="76" y="103.5" text-anchor="middle">1</text>
          <circle class="svg-acc" cx="176" cy="98" r="11" />
          <text class="svg-num" x="176" y="102.5" text-anchor="middle">2</text>
        </svg>
        <figcaption>① Activez le mode développeur dans les paramètres. ② La ligne « Copier l’identifiant » apparaît dans le menu du message.</figcaption>
      </figure>
      <p class="aide-lb">D’abord, activer le mode développeur (une seule fois)</p>
      <ol class="steps">
        <li><b>Téléphone</b> : touchez votre photo en bas à droite, puis « Avancé » (ou « Paramètres de l’app », puis « Avancé »), et allumez « Mode développeur ».</li>
        <li><b>Ordinateur</b> : cliquez sur la roue dentée en bas à gauche (« Paramètres utilisateur »), puis « Avancé », et allumez « Mode développeur ».</li>
        <li>Le nom exact des menus peut un peu changer d’une version de Discord à l’autre : cherchez le mot « développeur ».</li>
      </ol>
      <p class="aide-lb">Ensuite, copier l’identifiant</p>
      <ol class="steps">
        <li><b>Téléphone</b> : appui long sur le message, puis « Copier l’identifiant du message ».</li>
        <li><b>Ordinateur</b> : clic droit sur le message (ou « ⋯ »), puis « Copier l’identifiant du message ».</li>
        <li>Collez ces chiffres dans le champ « Lien ou identifiant du message ». Un identifiant fait environ 18 chiffres.</li>
      </ol>
    </section>

    <section class="aide-bloc" aria-labelledby="aide-fil">
      <h3 id="aide-fil">🧵 Si le message est dans un fil ou un post de forum</h3>
      <figure class="aide-fig">
        <svg viewBox="0 0 200 120" width="200" height="120" role="img"
          aria-label="Schéma : à gauche, la liste des messages d’un salon ; l’un d’eux porte une pastille de fil, reliée par une flèche à un panneau de droite, le fil, qui contient le message à suivre.">
          <rect class="svg-trait svg-sf" x="6" y="8" width="104" height="104" rx="8" stroke-width="2" />
          <rect class="svg-doux" x="14" y="18" width="50" height="5" rx="2.5" />
          <rect class="svg-doux" x="14" y="28" width="72" height="5" rx="2.5" />
          <rect class="svg-trait svg-accs" x="14" y="42" width="88" height="34" rx="6" stroke-width="1.5" />
          <rect class="svg-acc" x="20" y="48" width="48" height="5" rx="2.5" />
          <rect class="svg-trait svg-sf" x="20" y="58" width="76" height="12" rx="6" stroke-width="1.5" />
          <path class="svg-trait" d="M27 61 h10 a3 3 0 0 1 3 3 v1 a3 3 0 0 1 -3 3 h-4 l-3 3 v-3 h-3 a3 3 0 0 1 -3 -3 v-1 a3 3 0 0 1 3 -3 z" fill="none" stroke-width="1.2" />
          <rect class="svg-doux" x="48" y="62" width="40" height="4" rx="2" />
          <rect class="svg-doux" x="14" y="86" width="60" height="5" rx="2.5" />
          <rect class="svg-doux" x="14" y="96" width="40" height="5" rx="2.5" />
          <path class="svg-fleche" d="M104 62 H124 M118 56 L124 62 L118 68" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          <rect class="svg-trait svg-sf" x="130" y="8" width="64" height="104" rx="8" stroke-width="2" />
          <rect class="svg-doux" x="138" y="18" width="40" height="6" rx="3" />
          <rect class="svg-trait svg-accs" x="136" y="34" width="52" height="30" rx="6" stroke-width="1.5" />
          <rect class="svg-acc" x="142" y="41" width="36" height="5" rx="2.5" />
          <rect class="svg-acc" x="142" y="51" width="24" height="5" rx="2.5" />
          <rect class="svg-doux" x="138" y="76" width="44" height="5" rx="2.5" />
          <rect class="svg-doux" x="138" y="87" width="30" height="5" rx="2.5" />
        </svg>
        <figcaption>Le message est dans le fil, pas dans le salon : le fil a son propre identifiant.</figcaption>
      </figure>
      <ul class="steps">
        <li><b>Avec le lien</b> : ouvrez le fil (ou le post), puis copiez le lien du message comme ci-dessus. Le lien contient déjà l’identifiant du fil : le site le repère tout seul, il n’y a rien d’autre à remplir.</li>
        <li><b>Avec l’identifiant seul</b> : copiez aussi celui du fil. Mode développeur allumé, faites un appui long (téléphone) ou un clic droit (ordinateur) sur le nom du fil ou du post, puis « Copier l’identifiant du fil ». Collez-le dans « Identifiant du fil ».</li>
        <li>Un post de forum est un fil : la marche à suivre est la même.</li>
      </ul>
    </section>
  </details>
</template>
