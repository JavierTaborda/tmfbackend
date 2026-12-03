export interface CalculateQuotesItemDto {
    productId: number;
    quantity: number;
}
export interface CalculateQuotesDto {
    items: CalculateQuotesItemDto[];
}