<?php
/** @var string $view */
/** @var int $step */
/** @var int $done */
/** @var string $nonce */
/** @var string $css */
/** @var string $csrf */
/** @var array{kind: string, text: string}|null $notice */
/** @var array<int, string> $titles */
/** @var list<array{status: string, title: string, text: string}> $checks */
/** @var array<string, mixed>|null $envDb */
/** @var array<string, mixed> $form */
/** @var array<string, mixed> $legal */
/** @var bool $hasSavedPassword */
/** @var bool $dbOk */
/** @var \Closure $e */
/** @var bool $lockWritten */
/** @var list<array{status: string, title: string, text: string, path: string}> $exposure */

$locked = $view === 'locked';
$finished = $step === 7;
$current = $finished ? 6 : $step;
$icon = ['ok' => '✔', 'warn' => '!', 'bad' => '✖'];
$cls = ['ok' => 'ok', 'warn' => 'wa', 'bad' => 'ko'];
$state = ['ok' => 'Correct : ', 'warn' => 'Avertissement, non bloquant : ', 'bad' => 'Bloquant : '];
$blocked = \App\Install\Checks::hasBlocker($checks);
$hidden = '<input type="hidden" name="csrf" value="' . $e($csrf) . '">';
$exposureBad = \App\Install\Checks::hasBlocker($exposure);
// Résultat de l'auto-test d'exposition (étape 4) : une ligne par adresse testée.
$exposureList = static function () use ($exposure, $e, $icon, $cls, $state): string {
    $html = '';
    foreach ($exposure as $x) {
        $link = $x['status'] === 'warn' && !str_starts_with($x['path'], 'storage/')
            ? ' <a href="' . $e($x['path']) . '" target="_blank" rel="noopener noreferrer">Ouvrir ce lien</a>'
            : '';
        $html .= '<div class="ck"><span class="bd ' . $cls[$x['status']] . '" aria-hidden="true">' . $icon[$x['status']] . '</span><div><b><span class="vh">' . $state[$x['status']] . '</span>'
            . $e($x['title']) . '</b><small' . ($x['status'] === 'bad' ? ' class="red"' : '') . '>' . $e($x['text']) . $link . '</small></div></div>';
    }

    return $html;
};
$next = [
    3 => 'Création des tables de la base',
    4 => 'Clé de chiffrement et fichier de configuration (automatique)',
    5 => 'Informations des pages légales : nom ou pseudo de l’éditeur, adresse de contact',
    6 => 'Fin : l’installeur se verrouille',
];
?>
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title><?= $locked ? 'Installation déjà effectuée' : 'Installation' ?> — Webhook Messages</title>
<style nonce="<?= $e($nonce) ?>"><?= $css ?></style>
</head>
<body>
<div class="app">
<header class="top"><span class="brand"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect class="lg1" width="34" height="34" rx="11"/><path class="lg2" d="M8 17 27 8l-5 19-5.5-6.7z"/><path class="lg3" d="M16.5 20.3 27 8"/></svg><span>Installation</span></span>
<div class="theme" role="radiogroup" aria-label="Thème">
<label><input type="radio" name="th" id="th-auto" checked><span aria-hidden="true">◐</span><b class="vh">Thème automatique</b></label>
<label><input type="radio" name="th" id="th-light"><span aria-hidden="true">☀</span><b class="vh">Thème clair</b></label>
<label><input type="radio" name="th" id="th-dark"><span aria-hidden="true">☾</span><b class="vh">Thème sombre</b></label>
</div></header>
<?php if ($locked): ?>
<h1>Installation déjà effectuée</h1>
<section class="sec"><p>Ce site est déjà installé : cette page ne peut plus être relancée.</p>
<p class="hint">Supprimez le fichier install.php depuis le gestionnaire de fichiers de cPanel. Pour réinstaller volontairement un site de test, consultez le mode d’emploi.</p></section>
<?php else: ?>
<div class="steps" role="img" aria-label="Étape <?= $current ?> sur 6">
<?php for ($i = 1; $i <= 6; $i++): ?>
<?php if ($i > 1): ?><span class="bl<?= $finished || $i <= $current ? ' done' : '' ?>"></span><?php endif; ?>
<?php if ($finished || $i < $current): ?><span class="st done">✓</span><?php elseif ($i === $current): ?><span class="st cur"><?= $i ?></span><?php else: ?><span class="st"><?= $i ?></span><?php endif; ?>
<?php endfor; ?>
</div>
<h1><?= $finished ? 'Installation terminée' : 'Étape ' . $current . ' sur 6 : ' . $e(mb_strtolower($titles[$current])) ?></h1>

<?php if ($current > 1 && !$finished): ?>
<section class="sec"><h2>1. Vérification de l’hébergement <span class="tag ok">Terminée</span></h2>
<?php foreach ($checks as $c): ?><div class="ck"><span class="bd <?= $cls[$c['status']] ?>" aria-hidden="true"><?= $icon[$c['status']] ?></span><div><b><span class="vh"><?= $state[$c['status']] ?></span><?= $e($c['title']) ?></b><small><?= $e($c['text']) ?></small></div></div><?php endforeach; ?>
</section>
<?php endif; ?>

<?php if ($current > 4 && !$finished && $exposure !== []): ?>
<section class="sec"><h2>4. Code et configuration inaccessibles depuis le web <span class="tag ok">Vérifié</span></h2>
<?= $exposureList() ?>
</section>
<?php endif; ?>

<?php if ($notice !== null): ?>
<div class="note <?= $notice['kind'] === 'ok' ? 'ok' : 'er' ?> mt2" role="<?= $notice['kind'] === 'ok' ? 'status' : 'alert' ?>"><span aria-hidden="true"><?= $notice['kind'] === 'ok' ? '✔' : '✖' ?></span><span><?= $e($notice['text']) ?></span></div>
<?php endif; ?>

<?php if ($finished): ?>
<section class="sec"><h2>6. Fin <span class="tag ok">Terminée</span></h2>
<p>L’installation est terminée et l’installeur est verrouillé<?= $lockWritten ? '' : ' (le fichier de verrou n’a pas pu être écrit ; la base fait foi)' ?>.</p>
<p class="lnk"><a class="btn pri full" href="./">Ouvrir la page d’accueil ›</a></p></section>
<div class="note wa mt2"><span aria-hidden="true">⚠</span><span><b>Supprimez le fichier install.php</b> depuis le gestionnaire de fichiers de cPanel. Même sans cela, il refusera de se relancer.</span></div>
<?php elseif ($current === 1): ?>
<section class="sec"><h2>1. Vérification de l’hébergement <span class="tag cur">En cours</span></h2>
<?php foreach ($checks as $c): ?><div class="ck"><span class="bd <?= $cls[$c['status']] ?>" aria-hidden="true"><?= $icon[$c['status']] ?></span><div><b><span class="vh"><?= $state[$c['status']] ?></span><?= $e($c['title']) ?></b><small><?= $e($c['text']) ?></small></div></div><?php endforeach; ?>
<?php if ($blocked): ?><div class="note er" role="alert"><span aria-hidden="true">✖</span><span><b>Un point bloquant (marqué ✖) doit être corrigé :</b> corrigez-le, puis rechargez cette page.</span></div><?php endif; ?>
<form method="post" action="install.php?etape=1"><?= $hidden ?><button class="btn pri full mt" type="submit"<?= $blocked ? ' disabled' : '' ?>>Continuer vers l’étape 2 ›</button></form>
</section>
<?php elseif ($current === 2): ?>
<section class="sec"><h2>2. Base de données <span class="tag cur">En cours</span></h2>
<?php if ($envDb !== null): ?>
<p class="hint">L’hébergement fournit déjà les accès à la base : ils sont utilisés tels quels, sans être recopiés dans le fichier de configuration.</p>
<p class="l">Les accès à la base sont fournis par l’hébergement. Testez la connexion pour continuer.</p>
<form method="post" action="install.php?etape=2"><?= $hidden ?><input type="hidden" name="action" value="test"><button class="btn full mt" type="submit">Tester la connexion</button></form>
<?php else: ?>
<p class="hint">Créez d’abord la base dans cPanel, rubrique « Bases de données MySQL », puis recopiez les informations ici. Seule une base située sur le même hébergement (« localhost ») est acceptée.</p>
<form method="post" action="install.php?etape=2" autocomplete="off"><?= $hidden ?><input type="hidden" name="action" value="test">
<label class="l" for="h">Serveur</label><input id="h" name="host" type="text" value="<?= $e($form['host'] ?? (getenv('DB_HOST') ?: 'localhost')) ?>" autocapitalize="off" spellcheck="false">
<label class="l" for="n">Nom de la base</label><input id="n" name="name" type="text" value="<?= $e($form['name'] ?? (getenv('DB_NAME') ?: '')) ?>" autocapitalize="off" spellcheck="false">
<label class="l" for="u">Utilisateur</label><input id="u" name="user" type="text" value="<?= $e($form['user'] ?? (getenv('DB_USER') ?: '')) ?>" autocapitalize="off" spellcheck="false">
<label class="l" for="p">Mot de passe</label><input id="p" name="password" type="password" value="" autocomplete="new-password"<?= $hasSavedPassword ? ' placeholder="(inchangé)"' : '' ?>>
<button class="btn full mt" type="submit">Tester la connexion</button></form>
<?php endif; ?>
<form method="post" action="install.php?etape=2"><?= $hidden ?><input type="hidden" name="action" value="continue"><button class="btn pri full mt" type="submit"<?= $dbOk ? '' : ' disabled' ?>>Continuer vers l’étape 3 ›</button></form>
</section>
<?php elseif ($current === 3): ?>
<section class="sec"><h2>3. Création des tables <span class="tag cur">En cours</span></h2>
<p>L’installeur crée les tables de la base. Vous pouvez relancer cette étape sans risque : ce qui existe déjà n’est pas touché.</p>
<form method="post" action="install.php?etape=3"><?= $hidden ?><button class="btn pri full mt" type="submit">Créer les tables et continuer vers l’étape 4 ›</button></form></section>
<?php elseif ($current === 4): ?>
<section class="sec"><h2>4. Clé de chiffrement et configuration <span class="tag cur">En cours</span></h2>
<p>L’installeur vérifie d’abord que le code et la configuration sont inaccessibles depuis le web (auto-test), puis génère une clé de chiffrement unique pour protéger les webhooks enregistrés et écrit le fichier de configuration (config/config.local.php), lisible par vous seul. Rien n’est à saisir.</p>
<?php if ($exposure !== []): ?>
<h3 class="sub">Auto-test : code et configuration inaccessibles depuis le web</h3>
<?= $exposureList() ?>
<?php if ($exposureBad): ?><div class="note er" role="alert"><span aria-hidden="true">✖</span><span><b>Des fichiers sont exposés (marqués ✖).</b> Corrigez avant de continuer, puis relancez cette étape.</span></div><?php endif; ?>
<?php endif; ?>
<form method="post" action="install.php?etape=4"><?= $hidden ?><button class="btn pri full mt" type="submit">Générer la clé et écrire la configuration ›</button></form></section>
<?php elseif ($current === 5): ?>
<section class="sec"><h2>5. Pages légales <span class="tag cur">En cours</span></h2>
<p class="hint">Ces informations apparaîtront dans les pages « Mentions légales » et « Confidentialité ». Un pseudonyme est accepté.</p>
<form method="post" action="install.php?etape=5"><?= $hidden ?>
<label class="l" for="ed">Nom ou pseudonyme de l’éditeur</label><input id="ed" name="editor" type="text" maxlength="120" required value="<?= $e($legal['editor'] ?? '') ?>">
<label class="l" for="ct">Adresse de contact</label><input id="ct" name="contact" type="text" inputmode="email" maxlength="254" required value="<?= $e($legal['contact'] ?? '') ?>" autocapitalize="off" spellcheck="false">
<button class="btn pri full mt" type="submit">Continuer vers l’étape 6 ›</button></form></section>
<?php else: ?>
<section class="sec"><h2>6. Fin <span class="tag cur">En cours</span></h2>
<p>Dernière étape : l’installeur écrit son verrou (storage/install.lock) pour ne plus pouvoir être relancé.</p>
<form method="post" action="install.php?etape=6"><?= $hidden ?><button class="btn pri full mt" type="submit">Terminer l’installation</button></form></section>
<?php endif; ?>

<?php if (!$finished && $current < 6): ?>
<section class="sec next"><h2>Les étapes suivantes</h2>
<?php foreach ($next as $n => $label): if ($n > $current): ?><div class="ck"><span class="nb"><?= $n ?></span><span><?= $e($label) ?></span></div><?php endif; endforeach; ?>
</section>
<?php endif; ?>
<?php if (!$finished): ?>
<div class="note wa mt2"><span aria-hidden="true">⚠</span><span><b>À la fin, supprimez le fichier install.php</b> depuis le gestionnaire de fichiers de cPanel. Même sans cela, il refusera de se relancer.</span></div>
<?php endif; ?>
<?php endif; ?>
<div class="foot">Aucune donnée n’est envoyée à l’extérieur pendant l’installation.</div>
</div>
</body>
</html>
