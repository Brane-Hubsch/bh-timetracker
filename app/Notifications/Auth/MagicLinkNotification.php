<?php

namespace App\Notifications\Auth;

use App\Models\User;
use App\Support\Mail\TimeReportMail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class MagicLinkNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public string $url, public int $lifetimeMinutes)
    {
        //
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $brand = TimeReportMail::brand();
        $body = $notifiable instanceof User
            ? __('Hi :name! Open the link to continue to :app.', ['name' => $notifiable->name, 'app' => $brand])
            : __('Open the link to continue to :app.', ['app' => $brand]);

        return (new TimeReportMail(
            __('Your sign-in link'),
            __('A sign-in link was created for this address. If you did not request the link, you can ignore this email.'),
        ))
            ->subject(__('Your sign-in link for :app', ['app' => $brand]))
            ->line($body)
            ->action(__('Sign in'), $this->url)
            ->line(trans_choice(
                'The link can be used once and is valid for :count minute.|The link can be used once and is valid for :count minutes.',
                $this->lifetimeMinutes,
            ));
    }
}
