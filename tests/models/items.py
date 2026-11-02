from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey
from moderls import db

class Items(db.Model):
    __tablename__ = "items"

    item_id: Mapped[int] = mapped_column(primary_key=True)
    item_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    item_image: Mapped[str] = mapped_column(String, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer,nullable=False)
    price: Mapped[int] = mapped_column(Integer)
    cordinate: Mapped[int] = mapped_column(Integer)

    # foreig relation with sub block
    sub_block_id: Mapped[int | None] = mapped_column(ForeignKey("subBlocks.id"))
    location: Mapped["SubBlocks"] = relationship("SubBlocks", back_populates="items")

    # relationship with updates
    updates: Mapped[list["Stock_Update"]] = relationship("Stock_Update", back_populates="updated_item")

    # relationship with sells
    sells: Mapped[list["Sells"]] = relationship("Sells", back_populates="sold_item")