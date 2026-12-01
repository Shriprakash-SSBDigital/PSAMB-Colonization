using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class deletemigration : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TransferDetails",
                schema: "dbo");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Add CreateTable here if you need rollback support.
        }
    }
}
