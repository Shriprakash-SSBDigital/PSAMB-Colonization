using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    public class TransferDetails
    {
        [Key]
        public int ID { get; set; }
        public string? AllotteeCode { get; set; }
        public int? DistrictId { get; set; }
        public int? BranchId { get; set; }
        public int? MandiId { get; set; }
        public int? PlotTypeId { get; set; }
        public int? PlotNo { get; set; }
        public string? PlotSize { get; set; }
        public string? AllotteeName { get; set; }
        public string? AllotteeFatherName { get; set; }
        public string? AllotteeMobileNo { get; set; }
        public string? AllotteeEmail { get; set; }
        public int? AllotteeStateId { get; set; }
        public int? AllotteeDistrictId { get; set; }
        public int? AllotteeCityId { get; set; }
        public string? AllotteeAddress { get; set; }
        public string? AadharNumber { get; set; }
        public string? PanNumber { get; set; }
        public string? PanDocument { get; set; }
        public bool? LastPaymentReceipt { get; set; }
        public bool? NoDueCertificate { get; set; }
        public bool? BForm { get; set; }
        public bool? ConveyanceDeed { get; set; }
        public bool? SaleDeed { get; set; }
        public bool? PermissionToSellCertificate { get; set; }
        public bool? PartnershipDeed { get; set; }
        public bool? NOCFromConcernedBank { get; set; }
        public bool? DeathCertificate { get; set; }
        public bool? LegalHeirCertificate { get; set; }
        public int? TransferTypeID { get; set; }
        public int? PropertyID { get; set; }
        public bool? WillOption { get; set; }
        public bool? PowerOfAttorney { get; set; }
        public bool? RequiredNotarizedDocument { get; set; }

        public bool? IsActive { get; set; }

        public bool? IsDeleted { get; set; }

        public string? CreatedBy { get; set; }

        public DateTime? CreatedDate { get; set; }

        public string? ModifiedBy { get; set; }

        public DateTime? ModifiedDate { get; set; }

        public string? Remarks { get; set; }
        public int? Status { get; set; }
        //public string? TokenNo { get; set; }

    }

    public class TransferType
    {
        [Key]
        public int? ID { get; set; }
        public string? TransferTypeName { get; set; }
    }

    public class TransferPropertySlot
    {
        [Key]
        public int SlotId { get; set; }
        public int PropertyId { get; set; }
        public string? PropertyCode { get; set; }
        public int TransferID { get; set; }
        public string? SlotToken { get; set; }
        public DateOnly SlotDate { get; set; }
        public TimeOnly SlotTime { get; set; }
        public bool IsActive { get; set; } = true;
        public string? CreatedBy { get; set; }
        public DateTime CreatedDate { get; set; } = DateTime.Now;
        public string? ModifiedBy { get; set; }
        public DateTime ModifiedDate { get; set; } = DateTime.Now;
    }

}
