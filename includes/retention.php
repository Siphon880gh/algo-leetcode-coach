<?php
/**
 * Learning retention helpers (weng/.agents/skills/learning-retention). Browser-only state; PHP only
 * labels units and categories so assets/js/retention.js can find them.
 *
 * Units: every item in every section counts once, keyed by a stable id —
 *   guide:<slug> (Algo Guides and Cursor AI Guides), session:<slug> (Step-by-step), game:<slug> (Mini games),
 *   lc:<number> (a problem in the curated lists; the same problem in Blind 75 and NeetCode 150 is one unit).
 * Category path (breadcrumb): Section > Category > Subcategory, e.g. "Algo Guides > LeetCode > Arrays";
 * curated problems: "Lists > <pattern>".
 */

declare(strict_types=1);

/** Unit type for a browse script or detail-page kind: guide, session, or game ('' if none). */
function retention_unit_type(string $scriptOrFrom): string
{
    $map = [
        'guides/index.php' => 'guide', 'guide' => 'guide',
        'coaching/index.php' => 'session', 'session' => 'session',
        'games/index.php' => 'game', 'game' => 'game',
    ];

    return $map[$scriptOrFrom] ?? '';
}

/**
 * Section label used as the first breadcrumb step.
 *
 * @param array<string, mixed> $meta     item meta (guides use meta.kind)
 * @param array<string, mixed> $query    browse base query (guides use kind)
 */
function retention_section(string $scriptOrFrom, array $meta = [], array $query = []): string
{
    $type = retention_unit_type($scriptOrFrom);
    if ($type === 'guide') {
        $kind = $query['kind'] ?? ($meta['kind'] ?? null);
        return guide_kind_label(normalize_guide_kind($kind));
    }
    if ($type === 'session') {
        return 'Step-by-step';
    }
    if ($type === 'game') {
        return 'Mini games';
    }

    return '';
}

/** ` data-rt-unit="type:slug"` for a tile title, or ''. */
function retention_unit_attr(string $script, string $slug): string
{
    $type = retention_unit_type($script);
    if ($type === '' || $slug === '') {
        return '';
    }

    return ' data-rt-unit="' . e($type . ':' . $slug) . '"';
}

/**
 * ` data-rt-cat="A > B" data-rt-total="N"` for a category heading or option (recency + done/total).
 *
 * @param list<string> $path
 */
function retention_cat_attr(array $path, int $total): string
{
    $path = array_values(array_filter(array_map('strval', $path), static function (string $p): bool {
        return trim($p) !== '';
    }));
    if ($path === []) {
        return '';
    }

    return ' data-rt-cat="' . e(implode(' > ', $path)) . '" data-rt-total="' . $total . '"';
}
