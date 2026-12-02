<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Indexes for foreign keys that are not the leading column of an existing index. Postgres does not
 * index foreign keys automatically and has no skip scan, so lookups by these columns alone read the
 * whole table.
 *
 * The time entries index covers the reported time per project (`withSum('timeEntries')` on the
 * project list, the dashboard, the project page and the project follow-up), including the billable
 * sum, without reading the table.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('time_entries', function (Blueprint $table) {
            $table->index(['project_id', 'is_billable', 'duration_seconds'], 'time_entries_project_time_index');
            $table->index('user_id');
        });

        Schema::table('running_timers', function (Blueprint $table) {
            $table->index('project_id');
        });

        Schema::table('absences', function (Blueprint $table) {
            $table->index('user_id');
        });

        Schema::table('organization_invitations', function (Blueprint $table) {
            $table->index('invited_by');
        });

        Schema::table('organization_exports', function (Blueprint $table) {
            $table->index('requested_by');
        });
    }

    public function down(): void
    {
        Schema::table('time_entries', function (Blueprint $table) {
            $table->dropIndex('time_entries_project_time_index');
            $table->dropIndex(['user_id']);
        });
        Schema::table('running_timers', fn (Blueprint $table) => $table->dropIndex(['project_id']));
        Schema::table('absences', fn (Blueprint $table) => $table->dropIndex(['user_id']));
        Schema::table('organization_invitations', fn (Blueprint $table) => $table->dropIndex(['invited_by']));
        Schema::table('organization_exports', fn (Blueprint $table) => $table->dropIndex(['requested_by']));
    }
};
