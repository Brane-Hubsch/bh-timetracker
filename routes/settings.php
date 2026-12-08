<?php

use App\Http\Controllers\Organizations\OrganizationAbsenceTypeController;
use App\Http\Controllers\Organizations\OrganizationController;
use App\Http\Controllers\Organizations\OrganizationExportController;
use App\Http\Controllers\Organizations\OrganizationHolidayController;
use App\Http\Controllers\Organizations\OrganizationImportController;
use App\Http\Controllers\Organizations\OrganizationInvitationController;
use App\Http\Controllers\Organizations\OrganizationLogoController;
use App\Http\Controllers\Organizations\OrganizationMemberController;
use App\Http\Controllers\Settings\AiConnectionController;
use App\Http\Controllers\Settings\AppearanceController;
use App\Http\Controllers\Settings\NumberFormatController;
use App\Http\Controllers\Settings\ProfileAvatarController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Http\Controllers\Settings\SidebarOrderController;
use App\Http\Controllers\Settings\SidebarVisibilityController;
use App\Http\Controllers\Settings\TimerPreferenceController;
use App\Http\Middleware\ConfirmSecurityAccess;
use App\Http\Middleware\EnsureOrganizationMembership;
use App\Http\Responses\SettingsOverlayResponse;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::patch('settings/profile/number-format', NumberFormatController::class)->name('profile.number-format.update');
    Route::patch('settings/profile/timer', TimerPreferenceController::class)->name('profile.timer.update');
    Route::post('settings/profile/avatar', [ProfileAvatarController::class, 'update'])->name('profile.avatar.update');
    Route::delete('settings/profile/avatar', [ProfileAvatarController::class, 'destroy'])->name('profile.avatar.destroy');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])
        ->middleware(RequirePassword::class)
        ->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(ConfirmSecurityAccess::class)
        ->name('security.edit');

    Route::patch('settings/passkeys/{passkey}', [SecurityController::class, 'rename'])
        ->middleware(RequirePassword::class)
        ->name('passkeys.rename');

    Route::get('settings/appearance', fn () => new SettingsOverlayResponse('settings/appearance'))->name('appearance.edit');
    Route::patch('settings/appearance', [AppearanceController::class, 'update'])->name('appearance.update');
    Route::get('settings/sidebar', fn () => new SettingsOverlayResponse('settings/sidebar'))->name('sidebar.edit');
    Route::patch('settings/sidebar/visibility', SidebarVisibilityController::class)->name('sidebar.visibility.update');
    Route::patch('settings/sidebar/order', SidebarOrderController::class)->name('sidebar.order.update');

    Route::get('settings/ai-connections', [AiConnectionController::class, 'edit'])->name('ai-connections.edit');
    Route::delete('settings/ai-connections/{client}', [AiConnectionController::class, 'destroy'])->name('ai-connections.destroy');

    Route::get('settings/organizations', [OrganizationController::class, 'index'])->name('organizations.index');
    Route::post('settings/organizations', [OrganizationController::class, 'store'])->name('organizations.store');

    Route::middleware(EnsureOrganizationMembership::class)->group(function () {
        Route::get('settings/organizations/{organization}', [OrganizationController::class, 'edit'])->name('organizations.edit');
        Route::patch('settings/organizations/{organization}', [OrganizationController::class, 'update'])->name('organizations.update');
        Route::delete('settings/organizations/{organization}', [OrganizationController::class, 'destroy'])->name('organizations.destroy');
        Route::post('settings/organizations/{organization}/logo', [OrganizationLogoController::class, 'update'])->name('organizations.logo.update');
        Route::delete('settings/organizations/{organization}/logo', [OrganizationLogoController::class, 'destroy'])->name('organizations.logo.destroy');
        Route::post('settings/organizations/{organization}/switch', [OrganizationController::class, 'switch'])->name('organizations.switch');
        Route::delete('settings/organizations/{organization}/leave', [OrganizationController::class, 'leave'])->name('organizations.leave');

        Route::patch('settings/organizations/{organization}/members/{user}', [OrganizationMemberController::class, 'update'])->name('organizations.members.update');
        Route::delete('settings/organizations/{organization}/members/{user}', [OrganizationMemberController::class, 'destroy'])->name('organizations.members.destroy');
        Route::patch('settings/organizations/{organization}/members/{user}/rate', [OrganizationMemberController::class, 'rate'])->name('organizations.members.rate');
        Route::post('settings/organizations/{organization}/members/{user}/deactivate', [OrganizationMemberController::class, 'deactivate'])->name('organizations.members.deactivate');
        Route::post('settings/organizations/{organization}/members/{user}/reactivate', [OrganizationMemberController::class, 'reactivate'])->name('organizations.members.reactivate');

        Route::get('settings/organizations/{organization}/import', [OrganizationImportController::class, 'create'])->name('organizations.import.create');
        Route::post('settings/organizations/{organization}/import', [OrganizationImportController::class, 'store'])->name('organizations.import.store');
        Route::get('settings/organizations/{organization}/import/{import}', [OrganizationImportController::class, 'show'])->whereUuid('import')->name('organizations.import.show');
        Route::post('settings/organizations/{organization}/import/{import}/columns', [OrganizationImportController::class, 'configureFortnox'])->whereUuid('import')->name('organizations.import.configure-fortnox');
        Route::post('settings/organizations/{organization}/import/{import}', [OrganizationImportController::class, 'import'])->whereUuid('import')->name('organizations.import.run');
        Route::delete('settings/organizations/{organization}/import/{import}', [OrganizationImportController::class, 'destroy'])->whereUuid('import')->name('organizations.import.destroy');

        Route::prefix('settings/organizations/{organization}/export')->name('organizations.export.')
            ->middleware(['can:export,organization', RequirePassword::class])
            ->group(function () {
                Route::get('/', [OrganizationExportController::class, 'show'])->name('show');
                Route::post('/', [OrganizationExportController::class, 'store'])->middleware('throttle:6,1')->name('store');
                Route::get('{export}', [OrganizationExportController::class, 'download'])->whereUuid('export')->name('download');
            });

        Route::post('settings/organizations/{organization}/holidays', [OrganizationHolidayController::class, 'store'])->name('organizations.holidays.store');
        Route::post('settings/organizations/{organization}/holidays/swedish', [OrganizationHolidayController::class, 'swedish'])->name('organizations.holidays.swedish');
        Route::delete('settings/organizations/{organization}/holidays/{holiday}', [OrganizationHolidayController::class, 'destroy'])->whereNumber('holiday')->name('organizations.holidays.destroy');

        Route::post('settings/organizations/{organization}/absence-types', [OrganizationAbsenceTypeController::class, 'store'])->name('organizations.absence-types.store');
        Route::patch('settings/organizations/{organization}/absence-types/{type}', [OrganizationAbsenceTypeController::class, 'update'])->name('organizations.absence-types.update');

        Route::post('settings/organizations/{organization}/invitations', [OrganizationInvitationController::class, 'store'])->name('organizations.invitations.store');
        Route::delete('settings/organizations/{organization}/invitations/{invitation}', [OrganizationInvitationController::class, 'destroy'])->name('organizations.invitations.destroy');
    });
});

Route::get('.well-known/passkey-endpoints', function () {
    return response()->json([
        'enroll' => route('security.edit'),
        'manage' => route('security.edit'),
    ]);
})->name('well-known.passkeys');
