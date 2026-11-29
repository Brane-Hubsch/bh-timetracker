<?php

namespace App\Notifications\Organizations;

use App\Models\OrganizationInvitation as OrganizationInvitationModel;
use App\Support\Mail\TimeReportMail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class OrganizationInvitation extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * Create a new notification instance.
     */
    public function __construct(public OrganizationInvitationModel $invitation)
    {
        //
    }

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        $organization = $this->invitation->organization;
        $inviter = $this->invitation->inviter;

        $message = (new TimeReportMail(
            __('You are invited to :organizationName', ['organizationName' => $organization->name]),
            __(':inviterName invited this address to :organizationName. If you were not expecting the invitation, you can ignore this email.', [
                'inviterName' => $inviter->name,
                'organizationName' => $organization->name,
            ]),
        ))
            ->subject(__("You've been invited to join :organizationName", ['organizationName' => $organization->name]))
            ->line(__(':inviterName has invited you to join :organizationName in :app. You can create an account when you open the invitation.', [
                'inviterName' => $inviter->name,
                'organizationName' => $organization->name,
                'app' => TimeReportMail::brand(),
            ]))
            ->action(__('Open invitation'), route('invitations.show', $this->invitation->code));

        if ($this->invitation->expires_at !== null) {
            $expiresAt = $this->invitation->expires_at;
            $days = $this->invitation->created_at?->diffInDays($expiresAt);

            $message->line($days !== null && $days >= 1 && $days === floor($days)
                ? trans_choice('The invitation is valid for :count day.|The invitation is valid for :count days.', (int) $days)
                : __('The invitation expires at :date UTC.', ['date' => $expiresAt->copy()->utc()->format('Y-m-d H:i')]));
        }

        return $message;
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'invitation_id' => $this->invitation->id,
            'organization_id' => $this->invitation->organization_id,
            'organization_name' => $this->invitation->organization->name,
            'role' => $this->invitation->role->value,
        ];
    }
}
