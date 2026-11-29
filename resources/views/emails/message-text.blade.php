@php
    $sections = [$brand, $heading, ...$introLines];

    if ($actionUrl !== null) {
        $sections[] = "$actionText: $actionUrl";
        $sections = [...$sections, ...$outroLines];
    }

    if ($detailLabel !== null) {
        $sections[] = implode("\n", [$detailLabel, ...$details]);
    }

    // The MIME part is text/plain, so the signed URL and other text must not be HTML-escaped.
    echo implode("\n\n", [...$sections, $reason, $automaticNotice])."\n";
@endphp
