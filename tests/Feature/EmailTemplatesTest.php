<?php

use App\Actions\Organizations\CreateOrganizationInvitation;
use App\Enums\OrganizationRole;
use App\Models\User;
use App\Notifications\Backups\BackupHasFailedNotification;
use App\Notifications\Backups\CleanupHasFailedNotification;
use App\Notifications\Backups\UnhealthyBackupWasFoundNotification;
use Illuminate\Http\Request;
use Illuminate\Mail\Transport\ArrayTransport;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Spatie\Backup\Events\BackupHasFailed;
use Spatie\Backup\Events\CleanupHasFailed;
use Spatie\Backup\Events\UnhealthyBackupWasFound;
use Symfony\Component\Mime\Email;

beforeEach(function () {
    config([
        'mail.default' => 'array',
        'mail.from.name' => 'TimeReport',
        'backup.notifications.mail.to' => 'ops@example.com',
        'backup.notifications.mail.from.address' => 'backup@example.com',
        'backup.notifications.notifications.'.BackupHasFailedNotification::class => ['mail'],
        'backup.notifications.notifications.'.CleanupHasFailedNotification::class => ['mail'],
        'backup.notifications.notifications.'.UnhealthyBackupWasFoundNotification::class => ['mail'],
    ]);

    app()->setLocale('sv');
});

function sentTimeReportMail(): Email
{
    $transport = Mail::mailer()->getSymfonyTransport();
    expect($transport)->toBeInstanceOf(ArrayTransport::class);
    expect($transport->messages())->toHaveCount(1);

    $mail = $transport->messages()->sole()->getOriginalMessage();
    expect($mail)->toBeInstanceOf(Email::class);

    return $mail;
}

it('renders and sends a sign-in email with a fallback to the same usable link', function () {
    config(['auth.magic_link_lifetime' => 7]);
    $user = User::factory()->create(['name' => 'Anna <test>']);

    $this->post(route('magic-link.store'), ['email' => $user->email])->assertSessionHas('status');

    $mail = sentTimeReportMail();
    $html = $mail->getHtmlBody();
    preg_match('/href="([^"]+\/login\/link\/[a-z0-9]+)"/i', $html, $match);
    $link = $match[1];

    expect($mail->getSubject())->toBe('Din inloggningslänk till TimeReport')
        ->and($mail->getTo()[0]->getAddress())->toBe($user->email)
        ->and($html)->toContain('lang="sv"', 'email-logo.png', 'Hej Anna &lt;test&gt;!', 'gäller i 7 minuter', 'Kopiera länken')
        ->and(substr_count($html, 'href="'.$link.'"'))->toBe(2)
        ->and($mail->getTextBody())->toContain('Anna <test>', $link);

    $this->post($link)->assertRedirect();
    $this->assertAuthenticatedAs($user);
});

it('sends an organization invitation using the actual invitation and its expiry', function () {
    $this->freezeTime();
    $inviter = User::factory()->create(['name' => 'Anna Andersson']);
    $organization = $inviter->currentOrganization;
    $invitation = app(CreateOrganizationInvitation::class)->handle($organization, $inviter, 'invitee@example.com', OrganizationRole::Member);

    $mail = sentTimeReportMail();
    $link = route('invitations.show', $invitation->code);

    expect($mail->getTo()[0]->getAddress())->toBe($invitation->email)
        ->and($mail->getHtmlBody())->toContain('Du är inbjuden till', 'Anna Andersson', 'Öppna inbjudan', 'Inbjudan gäller i 3 dagar.', $link)
        ->and($mail->getTextBody())->toContain($link);
});

it('preserves the signed verification link and recipient language in both email parts', function () {
    $user = User::factory()->unverified()->create(['locale' => 'en']);

    $this->actingAs($user)->post(route('verification.send'))->assertRedirect();

    $mail = sentTimeReportMail();
    $html = $mail->getHtmlBody();
    preg_match('/href="([^"]+\/email\/verify\/[^"]+)"/', $html, $match);
    $link = html_entity_decode($match[1]);

    expect($mail->getSubject())->toBe('Confirm your email address')
        ->and($html)->toContain('lang="en"', 'Confirm email address', '&amp;signature=')
        ->and($mail->getTextBody())->toContain($link)->not->toContain('&amp;')
        ->and(URL::hasValidSignature(Request::create($link)))->toBeTrue();

    $this->get($link)->assertRedirect();
    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
});

it('sends branded backup alerts through the configured Spatie event listener', function (Closure $event, string $heading, string $label, string $detail) {
    Exceptions::fake();
    $failure = $event();
    event($failure);

    $mail = sentTimeReportMail();

    expect($mail->getTo()[0]->getAddress())->toBe('ops@example.com')
        ->and($mail->getFrom()[0]->getAddress())->toBe('backup@example.com')
        ->and($mail->getHtmlBody())->toContain('lang="en"', 'email-error-text', $heading, $label, e($detail), 'Disk: unavailable-disk')
        ->and($mail->getHtmlBody())->not->toContain('class="email-link"')
        ->and($mail->getTextBody())->toContain($heading, $label, $detail, 'Environment: testing');

    if ($failure instanceof CleanupHasFailed) {
        Exceptions::assertReported(fn (RuntimeException $exception): bool => $exception === $failure->exception);
    }
})->with([
    'backup failure' => [
        fn () => new BackupHasFailed(new RuntimeException('Could not reach <storage>.'), 'unavailable-disk', 'remote-backup'),
        'TimeReport backup failed',
        'Exception message',
        'Could not reach <storage>.',
    ],
    'backup health check' => [
        fn () => new UnhealthyBackupWasFound('unavailable-disk', 'remote-backup', collect([
            ['check' => 'Maximum age', 'message' => 'The latest backup is too old.'],
            ['check' => 'Maximum size', 'message' => 'The backup quota was exceeded.'],
        ])),
        'TimeReport backup check failed',
        'Backup status',
        '[Maximum size] The backup quota was exceeded.',
    ],
    'cleanup failure' => [
        fn () => new CleanupHasFailed(new RuntimeException('Could not delete an old archive.'), 'unavailable-disk', 'remote-backup'),
        'TimeReport backup cleanup failed',
        'Exception message',
        'Could not delete an old archive.',
    ],
]);
