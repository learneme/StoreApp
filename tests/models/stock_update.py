from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey, DateTime,Column
from moderls import db

class Stock_Update(db.Model):
    __tablename__ = "stock_update"

    update_id: Mapped[int] = mapped_column(primary_key=True)
    update_date: Mapped[str] = Column(DateTime(timezone=True), server_default=func.now())
    action_type: Mapped[str] = mapped_column(String, nullable=False)
    note: Mapped[str] = mapped_column(String, nullable=False)


    #forign relation to items
    item_id: Mapped[int | None] = mapped_column(ForeignKey("items.id"))
    item: Mapped["Items"] = relationship("Items", back_populates="updates")

    #forign relation to worker
    worker_id: Mapped[int | None] = mapped_column(ForeignKey("workers.id"))
    worker: Mapped["Workers"] = relationship("Workers", back_populates="updates")


