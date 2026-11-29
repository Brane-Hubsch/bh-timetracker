<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->boolean('timer_enabled')->default(true);
        });

        // Seed from the user's last active organization. Keep the legacy value for rollback.
        DB::table('users')
            ->whereExists(function (Builder $query): void {
                $query->select('organizations.id')
                    ->from('organizations')
                    ->join('organization_members', 'organization_members.organization_id', '=', 'organizations.id')
                    ->whereColumn('organizations.id', 'users.current_organization_id')
                    ->whereColumn('organization_members.user_id', 'users.id')
                    ->whereNull('organization_members.deactivated_at')
                    ->whereNull('organizations.deleted_at')
                    ->where('organizations.timer_enabled', false);
            })
            ->update(['timer_enabled' => false]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('timer_enabled');
        });
    }
};
