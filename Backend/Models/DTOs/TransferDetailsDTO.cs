using System.ComponentModel.DataAnnotations;

namespace Backend.Models.DTOs
{
    public class TransferDetailsDTO
    {
            public int? Id { get; set; }
            public string? PropertyCode { get; set; }
            public int? PropertyId { get; set; }

            public int MandiId { get; set; }
            public int BranchId { get; set; }
            public int DistrictId { get; set; }
            public int? PlotTypeId { get; set; }
            public string? PlotSize { get; set; }
            public int? PlotNo { get; set; }
            public int? ApplicantId { get; set; }
            public string? CurrentOwnerName { get; set; }
            public string? FatherHusbandName { get; set; }

            public string? MobileNumber { get; set; }
            public string? Email { get; set; }
            public int? OwnerStateID { get; set; }
            public int? OwnerDistrtictID { get; set; }
            public int? OwnerCityID { get; set; }
            public string? Address { get; set; }
            public string? AadhaarNumber { get; set; }
            public string? PanNumber { get; set; }
            public int? Status { get; set; }
            public string? CreatedBy { get; set; }
            public DateTime? CreatedDate { get; set; }
            public string? DistrictName { get; set; }
            public string? BranchName { get; set; }
            public string? MandiName { get; set; }
            public string? PlotType { get; set; }

            public string? OwnerStateName { get; set; }
            public string? OwnerDistrtictName { get; set; }
            public string? OwnerCityName { get; set; }
            public string? Remarks { get; set; }
            //public string? LevelId { get; set; }

            // Uploaded Documents
            public bool? LastPaymentReceipt { get; set; }
            public bool? NoDueCertificate { get; set; }
            //public bool? BForm { get; set; }
            public bool? ConveyanceDeed { get; set; }
            public bool? SaleDeed { get; set; }
            public bool? PermissionToSellCertificate { get; set; }
            public bool? PartnershipDeed { get; set; }
            public bool? NOCFromConcernedBank { get; set; }
            public bool? DeathCertificate { get; set; }
            public bool? LegalHeirCertificate { get; set; }

            public string? SessionId { get; set; }
            public List<int>? DocumentIds { get; set; }
            public string? StatusName { get; set; }
            public int? TransferTypeID { get; set; }
            public bool? WillOption { get; set; }
            public bool? PowerOfAttorney { get; set; }
            public bool? RequiredNotarizedDocument { get; set; }
            public string? UserId { get; set; }
            public string? RoleName { get; set; }

            public string? ModifiedUserName { get; set; }
            public string? Label { get; set; }
            public string? LoggedInUserRole { get; set; }
            public string? TokenNo { get; set; }


    }
    public class TransferTypeDTO
    {
        public int? ID { get; set; }
        public string? TransferTypeName { get; set; }
    }


    public class UserDocumentDto
    {
        public int UserDocumentId { get; set; }
        public long? ApplicantId { get; set; }
        public string? TempSessionId { get; set; }
        public int DocumentCategoryId { get; set; }
        public int DocumentTypeId { get; set; }
        public string? DocumentNumber { get; set; }
        public string? OriginalFileName { get; set; }
        public string StoredFileName { get; set; } = string.Empty;
        public string? FileExtension { get; set; }
        public long FileSize { get; set; }
        public string RelativePath { get; set; } = string.Empty;
        public string FolderPath { get; set; } = string.Empty;
        public string? ContentType { get; set; }
        public bool IsActive { get; set; } = true;
        public bool IsDeleted { get; set; } = false;
        public DateTime CreatedDate { get; set; } = DateTime.UtcNow;
        public string? CreatedBy { get; set; }
    }

    public class TransferPropertySlotDto
    {
        public int SlotId { get; set; }

        public int PropertyId { get; set; }

        public string? PropertyCode { get; set; }

        public int TransferID { get; set; }

        public string? SlotToken { get; set; }

        //public string? DisplayToken { get; set; } = null!;

        public DateOnly SlotDate { get; set; }

        public TimeOnly SlotTime { get; set; }

        public bool? IsActive { get; set; } = true;
        public string? CreatedBy { get; set; }
        public DateTime CreatedDate { get; set; }
        public string? ModifiedBy { get; set; }
        public DateTime ModifiedDate { get; set; }
    }
   
}
