<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('time_entries', function (Blueprint $table) {
            $table->string('import_reference', 64)->nullable();
            $table->index(['organization_id', 'import_reference'], 'time_entries_org_import_reference_index');
        });
    }

    public function down(): void
    {
        Schema::table('time_entries', function (Blueprint $table) {
            $table->dropIndex('time_entries_org_import_reference_index');
            $table->dropColumn('import_reference');
        });
    }
};
