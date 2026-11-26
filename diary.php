<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

layout_start([
    'title' => 'Diary',
    'description' => 'Everything you have marked complete, newest first, with how many days ago and where it sits.',
    'active' => 'diary',
]);
?>

<div class="page-head">
    <h1>Diary</h1>
    <p>
        Everything you have marked complete in this browser — Algo Guides, Cursor AI Guides, Step-by-step sessions,
        mini games, and curated list problems — newest first, grouped by day. Each row shows where it sits
        (Section &gt; Category &gt; Subcategory) and how many days ago you finished it.
    </p>
</div>

<ul id="rt-diary-sections" class="rt-diary-sections" aria-label="Last done by section" hidden></ul>
<div id="rt-diary"></div>

<?php
layout_end();
